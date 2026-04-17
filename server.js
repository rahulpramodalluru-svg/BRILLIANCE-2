// Load environment variables from .env file
require("dotenv").config();

const express = require("express");
const bodyParser = require("body-parser");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const crypto = require("crypto");
const { Pool } = require("pg");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const validator = require("validator");

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware - configure Helmet to allow inline scripts
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      scriptSrcAttr: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
}));

// CORS support for API (needed for some browser scenarios)
app.use("/api/", (req, res, next) => {
  res.header("Access-Control-Allow-Origin", "same-origin");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 attempts per window
  message: {
    success: false,
    message:
      "Too many authentication attempts. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting for general API
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 200, // 200 requests per minute
  message: {
    success: false,
    message: "Too many requests. Please slow down.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiter to API routes
app.use("/api/", apiLimiter);

// Database configuration from environment variables
const dbConfig = {
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "postgres", // Connect to default database first
  password: process.env.DB_PASSWORD,
  port: parseInt(process.env.DB_PORT) || 5432,
};

// Validate required environment variables
if (!process.env.DB_PASSWORD) {
  console.error("ERROR: DB_PASSWORD environment variable is required");
  console.error(
    "Please set it before starting the server: export DB_PASSWORD=your_password",
  );
  process.exit(1);
}

// Input validation helpers
function isValidEmail(email) {
  return validator.isEmail(email);
}

function isValidPassword(password) {
  // At least 8 characters, with uppercase, lowercase, and number
  return validator.isStrongPassword(password, {
    minLength: 8,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0,
  });
}

function sanitizeString(str) {
  if (typeof str !== "string") return str;
  // Trim whitespace and limit length
  return validator.escape(validator.trim(str)).substring(0, 255);
}

// Generate session secret from environment or fail in production
let SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  if (process.env.NODE_ENV === "production") {
    console.error(
      "ERROR: SESSION_SECRET environment variable is required in production",
    );
    console.error("Sessions will not be secure without a persistent secret.");
    process.exit(1);
  }
  // Only use fallback for development
  SESSION_SECRET = crypto.randomBytes(64).toString("hex");
  console.warn(
    "WARNING: SESSION_SECRET not set. Using randomly generated secret (sessions won't persist across restarts)",
  );
}

let pool;

// Initialize database tables
async function initTables() {
  const client = await pool.connect();
  try {
    // Create users table if it doesn't exist
    const usersExists = await client.query(
      "SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'users')"
    );
    
    if (!usersExists.rows[0].exists) {
      // Create fresh users table with is_approved column
      await client.query(`
        CREATE TABLE users (
          id SERIAL PRIMARY KEY,
          full_name VARCHAR(100) NOT NULL,
          email VARCHAR(100) UNIQUE NOT NULL,
          phone VARCHAR(20),
          password VARCHAR(255) NOT NULL,
          is_approved BOOLEAN DEFAULT false,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } else {
      // Table exists — add is_approved column if missing
      const columnCheck = await client.query(`
        SELECT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'users' AND column_name = 'is_approved'
        )
      `);
      if (!columnCheck.rows[0].exists) {
        await client.query(`ALTER TABLE users ADD COLUMN is_approved BOOLEAN DEFAULT false`);
        // Auto-approve existing users (they registered before approval system existed)
        await client.query(`UPDATE users SET is_approved = true`);
        console.log("Added is_approved column and auto-approved existing users");
      }
    }

    // Create admins table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create contact_messages table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS contact_messages (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL,
        phone VARCHAR(20),
        subject VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) DEFAULT 'new',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create default admin if not exists (SECURE: credentials from environment)
    const adminExists = await client.query(
      "SELECT * FROM admins WHERE username = 'admin'",
    );
    if (adminExists.rows.length === 0) {
      const adminUsername = process.env.ADMIN_USERNAME || "admin";
      const adminPassword = process.env.ADMIN_PASSWORD;

      if (!adminPassword) {
        console.warn(
          "WARNING: ADMIN_PASSWORD not set. Admin account not created.",
        );
        console.warn(
          "Set ADMIN_USERNAME and ADMIN_PASSWORD environment variables to create an admin.",
        );
      } else {
        // Validate admin password strength - REJECT weak passwords
        if (!isValidPassword(adminPassword)) {
          console.error(
            "ERROR: ADMIN_PASSWORD does not meet security requirements.",
          );
          console.error(
            "Password must be at least 8 characters with uppercase, lowercase, and numbers.",
          );
          console.error(
            "Admin account NOT created. Please set a stronger password.",
          );
        } else {
          const hashedPassword = await bcrypt.hash(adminPassword, 12);
          await client.query(
            "INSERT INTO admins (username, password) VALUES ($1, $2)",
            [adminUsername, hashedPassword],
          );
          console.log(`Admin account created: ${adminUsername}`);
        }
      }
    }

    console.log("Database tables initialized successfully");
  } catch (error) {
    console.error("Error initializing database tables:", error);
  } finally {
    client.release();
  }
}

// Initialize database and start server
async function startServer() {
  // Middleware
  app.use(bodyParser.json());
  app.use(bodyParser.urlencoded({ extended: true }));
  app.use(express.static(path.join(__dirname, "public")));

  // Session configuration
  app.use(
    session({
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      },
    }),
  );

  try {
    // Connect to postgres database first
    const adminPool = new Pool(dbConfig);
    const client = await adminPool.connect();

    // Check if database exists, create if not
    const dbCheck = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = 'brilliance_academy'",
    );

    if (dbCheck.rows.length === 0) {
      await client.query("CREATE DATABASE brilliance_academy");
      console.log("Database brilliance_academy created successfully");
    } else {
      console.log("Database brilliance_academy already exists");
    }

    client.release();
    await adminPool.end();

    // Now connect to our application database
    dbConfig.database = "brilliance_academy";
    pool = new Pool(dbConfig);

    // Initialize tables
    await initTables();
  } catch (error) {
    console.error("Database initialization error:", error.message);
    console.log(
      "Note: Make sure PostgreSQL is running and password is correct",
    );
  }

  // Serve HTML files
  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
  });

  // Redirect /login to /login.html
  app.get("/login", (req, res) => {
    res.redirect("/login.html");
  });

  // Redirect /register to /register.html
  app.get("/register", (req, res) => {
    res.redirect("/register.html");
  });

  // Serve login.html
  app.get("/login.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "login.html"));
  });

  // Serve register.html
  app.get("/register.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "register.html"));
  });

  // Serve about.html
  app.get("/about.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "about.html"));
  });

  // Serve academics.html
  app.get("/academics.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "academics.html"));
  });

  // Serve sports.html
  app.get("/sports.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "sports.html"));
  });

  // Serve contact.html
  app.get("/contact.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "contact.html"));
  });

  // Serve admin.html
  app.get("/admin.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin.html"));
  });

  // Serve admin-login.html
  app.get("/admin-login.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin-login.html"));
  });

  // Serve members.html
  app.get("/members.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "members.html"));
  });

  // Serve contactMessages.html
  app.get("/contactMessages.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "contactMessages.html"));
  });

  // Serve analytics.html
  app.get("/analytics.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "analytics.html"));
  });

  // Serve favicon (returns 204 No Content if not found)
  app.get("/favicon.ico", (req, res) => {
    const faviconPath = path.join(__dirname, "public", "favicon.ico");
    const fs = require("fs");
    if (fs.existsSync(faviconPath)) {
      res.sendFile(faviconPath);
    } else {
      res.status(204).end();
    }
  });

  // Serve presentation.html
  app.get("/presentation.html", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "presentation.html"));
  });

  // Serve admin-login.js
  app.get("/admin-login.js", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin-login.js"));
  });

  // API Routes for Members

  // Register new user (with rate limiting applied)
  app.post("/api/register", authLimiter, async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected. Please start the server properly.",
      });
    }

    try {
      const { fullName, email, phone, password, confirmPassword } = req.body;

      // Validate required fields
      if (!fullName || !email || !password) {
        return res.status(400).json({
          success: false,
          message: "Full name, email, and password are required.",
        });
      }

      // Validate password confirmation matches
      if (password !== confirmPassword) {
        return res.status(400).json({
          success: false,
          message: "Passwords do not match.",
        });
      }

      // Sanitize and validate email
      const sanitizedEmail = sanitizeString(email);
      if (!isValidEmail(sanitizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      // Validate password strength
      if (!isValidPassword(password)) {
        return res.status(400).json({
          success: false,
          message:
            "Password must be at least 8 characters with uppercase, lowercase, and numbers.",
        });
      }

      // Sanitize full name
      const sanitizedFullName = sanitizeString(fullName);
      if (sanitizedFullName.length < 2) {
        return res.status(400).json({
          success: false,
          message: "Full name must be at least 2 characters.",
        });
      }

      // Sanitize phone if provided
      const sanitizedPhone = phone ? sanitizeString(phone) : null;

      // Check if user already exists
      const existingUser = await pool.query(
        "SELECT * FROM users WHERE email = $1",
        [sanitizedEmail],
      );

      if (existingUser.rows.length > 0) {
        return res
          .status(400)
          .json({ success: false, message: "Email already registered" });
      }

      // Hash password with 12 rounds for consistency
      const hashedPassword = await bcrypt.hash(password, 12);

      // Insert new user (requires admin approval before login)
      await pool.query(
        "INSERT INTO users (full_name, email, phone, password, is_approved) VALUES ($1, $2, $3, $4, $5)",
        [sanitizedFullName, sanitizedEmail, sanitizedPhone, hashedPassword, false],
      );

      res.json({
        success: true,
        message: "Registration successful! Please login.",
      });
    } catch (error) {
      console.error("Registration error:", error);
      res
        .status(500)
        .json({ success: false, message: "Server error during registration" });
    }
  });

  // Login user (with rate limiting applied)
  app.post("/api/login", authLimiter, async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected. Please start the server properly.",
      });
    }

    try {
      const { email, password } = req.body;

      // Validate required fields
      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required.",
        });
      }

      // Sanitize and validate email
      const sanitizedEmail = sanitizeString(email);
      if (!isValidEmail(sanitizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      // Find user
      const result = await pool.query("SELECT * FROM users WHERE email = $1", [
        sanitizedEmail,
      ]);

      if (result.rows.length === 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid email or password" });
      }

      const user = result.rows[0];

      // Check if user is approved by admin
      if (!user.is_approved) {
        return res
          .status(403)
          .json({ success: false, message: "Your account is pending admin approval. Please contact the administrator." });
      }

      // Check password
      const isMatch = await bcrypt.compare(password, user.password);

      if (!isMatch) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid email or password" });
      }

      // Set session
      req.session.user = {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        phone: user.phone,
      };

      res.json({
        success: true,
        message: "Login successful!",
        user: req.session.user,
      });
    } catch (error) {
      console.error("Login error:", error);
      res
        .status(500)
        .json({ success: false, message: "Server error during login" });
    }
  });

  // Logout user
  app.post("/api/logout", (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: "Logged out successfully" });
  });

  // Check session
  app.get("/api/session", (req, res) => {
    if (req.session.user) {
      res.json({ loggedIn: true, user: req.session.user });
    } else {
      res.json({ loggedIn: false });
    }
  });

  // ==================== Admin API Routes ====================

  // Admin login (with rate limiting applied)
  app.post("/api/admin/login", authLimiter, async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    try {
      const { username, password } = req.body;

      // Validate required fields
      if (!username || !password) {
        return res.status(400).json({
          success: false,
          message: "Username and password are required.",
        });
      }

      // Sanitize username
      const sanitizedUsername = sanitizeString(username);

      // Find admin
      const result = await pool.query(
        "SELECT * FROM admins WHERE username = $1",
        [sanitizedUsername],
      );

      if (result.rows.length === 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid username or password" });
      }

      const admin = result.rows[0];

      // Check password
      const isMatch = await bcrypt.compare(password, admin.password);

      if (!isMatch) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid username or password" });
      }

      // Set admin session
      req.session.admin = {
        id: admin.id,
        username: admin.username,
      };

      res.json({
        success: true,
        message: "Login successful!",
        admin: req.session.admin,
      });
    } catch (error) {
      console.error("Admin login error:", error);
      res
        .status(500)
        .json({ success: false, message: "Server error during login" });
    }
  });

  // Admin logout
  app.post("/api/admin/logout", (req, res) => {
    req.session.destroy();
    res.json({ success: true, message: "Logged out successfully" });
  });

  // Check admin session
  app.get("/api/admin/session", (req, res) => {
    if (req.session.admin) {
      res.json({ loggedIn: true, admin: req.session.admin });
    } else {
      res.json({ loggedIn: false });
    }
  });

  // Get admin stats
  app.get("/api/admin/stats", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      // Get total users
      const usersResult = await pool.query(
        "SELECT COUNT(*) as count FROM users",
      );
      const totalUsers = parseInt(usersResult.rows[0].count);

      // Get total messages
      const messagesResult = await pool.query(
        "SELECT COUNT(*) as count FROM contact_messages",
      );
      const totalMessages = parseInt(messagesResult.rows[0].count);

      // Get unread messages
      const unreadResult = await pool.query(
        "SELECT COUNT(*) as count FROM contact_messages WHERE status = 'new'",
      );
      const unreadMessages = parseInt(unreadResult.rows[0].count);

      // Get new users today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const newTodayResult = await pool.query(
        "SELECT COUNT(*) as count FROM users WHERE created_at >= $1",
        [today],
      );
      const newToday = parseInt(newTodayResult.rows[0].count);

      // Get users this month
      const firstDayOfMonth = new Date(
        today.getFullYear(),
        today.getMonth(),
        1,
      );
      const thisMonthResult = await pool.query(
        "SELECT COUNT(*) as count FROM users WHERE created_at >= $1",
        [firstDayOfMonth],
      );
      const thisMonth = parseInt(thisMonthResult.rows[0].count);

      res.json({
        success: true,
        totalUsers,
        totalMessages,
        unreadMessages,
        newToday,
        thisMonth,
      });
    } catch (error) {
      console.error("Stats error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Get all users (admin) with pagination
  app.get("/api/admin/users", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      // Parse pagination parameters with defaults
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      // Get total count for pagination metadata
      const countResult = await pool.query(
        "SELECT COUNT(*) as count FROM users",
      );
      const totalUsers = parseInt(countResult.rows[0].count);
      const totalPages = Math.ceil(totalUsers / limit);

      // Get paginated users
      const result = await pool.query(
        "SELECT id, full_name, email, phone, created_at, is_approved FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2",
        [limit, offset],
      );

      res.json({
        success: true,
        users: result.rows,
        pagination: {
          page,
          limit,
          totalUsers,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      });
    } catch (error) {
      console.error("Get users error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Delete user (admin)
  app.delete("/api/admin/users/:id", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      const { id } = req.params;

      // Validate that id is a valid integer
      const userId = parseInt(id, 10);
      if (isNaN(userId) || userId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID",
        });
      }

      const result = await pool.query(
        "DELETE FROM users WHERE id = $1 RETURNING id",
        [userId],
      );

      if (result.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, message: "User not found" });
      }

      res.json({ success: true, message: "User deleted successfully" });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Get all pending users (unapproved) for admin
  app.get("/api/admin/users/pending", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      const result = await pool.query(
        "SELECT id, full_name, email, phone, created_at FROM users WHERE is_approved = false ORDER BY created_at DESC",
      );

      res.json({
        success: true,
        users: result.rows,
      });
    } catch (error) {
      console.error("Get pending users error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Approve user (admin)
  app.post("/api/admin/users/:id/approve", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      const { id } = req.params;
      const userId = parseInt(id, 10);

      if (isNaN(userId) || userId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid user ID",
        });
      }

      // Get user details before approving
      const userResult = await pool.query(
        "SELECT id, full_name, email FROM users WHERE id = $1 AND is_approved = false",
        [userId],
      );

      if (userResult.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, message: "Pending user not found or already approved" });
      }

      const user = userResult.rows[0];

      // Approve user
      await pool.query(
        "UPDATE users SET is_approved = true WHERE id = $1",
        [userId],
      );

      res.json({
        success: true,
        message: "User approved successfully",
      });
    } catch (error) {
      console.error("Approve user error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Get all contact messages (admin) with pagination
  app.get("/api/admin/contacts", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      // Parse pagination parameters with defaults
      const page = Math.max(1, parseInt(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 20));
      const offset = (page - 1) * limit;

      // Get total count for pagination metadata
      const countResult = await pool.query(
        "SELECT COUNT(*) as count FROM contact_messages",
      );
      const totalMessages = parseInt(countResult.rows[0].count);
      const totalPages = Math.ceil(totalMessages / limit);

      // Get paginated messages
      const result = await pool.query(
        "SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT $1 OFFSET $2",
        [limit, offset],
      );

      res.json({
        success: true,
        contacts: result.rows,
        pagination: {
          page,
          limit,
          totalMessages,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      });
    } catch (error) {
      console.error("Get contacts error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Update contact message status (admin)
  app.patch("/api/admin/contacts/:id", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    if (!req.session.admin) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    try {
      const { id } = req.params;
      const { status } = req.body;

      // Validate status against allowed values
      const allowedStatuses = ["new", "read", "replied"];
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status. Must be one of: new, read, replied",
        });
      }

      const result = await pool.query(
        "UPDATE contact_messages SET status = $1 WHERE id = $2 RETURNING id",
        [status, id],
      );

      if (result.rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, message: "Message not found" });
      }

      res.json({ success: true, message: "Status updated successfully" });
    } catch (error) {
      console.error("Update contact error:", error);
      res.status(500).json({ success: false, message: "Server error" });
    }
  });

  // Submit contact form (public)
  app.post("/api/contact", async (req, res) => {
    if (!pool) {
      return res.status(500).json({
        success: false,
        message: "Database not connected",
      });
    }

    try {
      const { name, email, phone, subject, message } = req.body;

      if (!name || !email || !subject || !message) {
        return res.status(400).json({
          success: false,
          message: "Please fill in all required fields",
        });
      }

      // Sanitize inputs
      const sanitizedName = sanitizeString(name);
      const sanitizedEmail = sanitizeString(email);
      const sanitizedPhone = phone ? sanitizeString(phone) : null;
      const sanitizedSubject = sanitizeString(subject);
      const sanitizedMessage = validator
        .escape(validator.trim(message))
        .substring(0, 5000);

      // Validate email
      if (!isValidEmail(sanitizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      await pool.query(
        "INSERT INTO contact_messages (name, email, phone, subject, message) VALUES ($1, $2, $3, $4, $5)",
        [
          sanitizedName,
          sanitizedEmail,
          sanitizedPhone,
          sanitizedSubject,
          sanitizedMessage,
        ],
      );

      res.json({
        success: true,
        message: "Message sent successfully!",
      });
    } catch (error) {
      console.error("Contact submission error:", error);
      res.status(500).json({
        success: false,
        message: "Server error during submission",
      });
    }
  });

  // Start server
  app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🎓 BRILLIANCE ACADEMY - Server Running Successfully!    ║
║                                                           ║
║   Website: http://localhost:${PORT}                        ║
║                                                           ║
║   Press Ctrl+C to stop the server                        ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
  });
}

// Start the server
startServer();
