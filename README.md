# BRILLIANCE ACADEMY - MCA Major Project

A professional and advanced educational institution website built with modern web technologies.

## 🎯 Project Overview

**BRILLIANCE ACADEMY** is a comprehensive educational institution website featuring:
- Professional homepage with image slider
- About Us section with academy info, vision/mission, chairman's message
- Academics section with tuition programs, +1/+2 courses (JEE, NEET, EAPCET)
- Sports section highlighting archery program
- Contact Us with full details
- Members area with login/register functionality

## 🛠️ Technology Stack

- **Frontend**: HTML5, Advanced CSS3, Modern JavaScript (ES6+)
- **Backend**: Node.js with Express.js
- **Database**: PostgreSQL
- **Styling**: Custom CSS with gradients, animations, and responsive design
- **Icons**: Font Awesome 6.4.0
- **Fonts**: Google Fonts (Poppins)

### Security Dependencies
- **bcryptjs**: Secure password hashing
- **express-rate-limit**: Rate limiting to prevent brute force attacks
- **helmet**: Security headers (XSS protection, etc.)
- **validator**: Input validation and sanitization

## 📋 Features

### Header
- Logo (click to refresh/home)
- Top contact bar with phone, email, and social links
- Responsive navigation menu with dropdowns
- Mobile-friendly hamburger menu

### Home Section
- Automatic image slider with 3 slides
- Navigation controls (arrows and dots)
- Call-to-action buttons
- Statistics showcase (students, awards, faculty, years)

### About Us Section
- About Our Academy
- Vision & Mission
- Chairman's Message (with photo placeholder)
- Achievements (Academic & Sports tabs)

### Academics Section
- Tuition for 5th to 10th standard
- +1 and +2 programs:
  - JEE Mains
  - JEE Advanced
  - NEET
  - EAPCET
- Competitive Exams preparation
- Faculty showcase

### Sports Section
- Archery program details

### Contact Us
- Phone: 8501800842
- Email: brillianceacademy@gmail.com
- Social media links (Instagram, Facebook, Twitter)
- Address
- Contact form

### Members Area
- User registration
- User login
- Profile management
- Logout functionality

## 🚀 Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
- PostgreSQL

### Steps

1. **Install PostgreSQL**
   ```bash
   # Download and install PostgreSQL from https://www.postgresql.org/
   ```

2. **Configure Environment Variables**
   Copy `.env.example` to `.env` and configure:
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```
   
   Required environment variables:
   - `DB_PASSWORD` - PostgreSQL password (required)
   - `SESSION_SECRET` - Secret for session encryption (recommended for production)
   - `ADMIN_PASSWORD` - Password for admin account (required for admin access)

3. **Create Database**
   ```sql
   CREATE DATABASE brilliance_academy;
   ```

4. **Install Dependencies**
   ```bash
   npm install
   ```

5. **Start the Server**
   ```bash
   npm start
   # or for development with auto-reload
   npm run dev
   ```

6. **Access the Website**
   ```
   Open your browser and go to: http://localhost:3000
   ```

## 📁 Project Structure

```
BRILLIANCE-2/
├── .env.example         # Environment variables template
├── .gitignore           # Git ignore rules
├── package.json         # Node.js dependencies
├── server.js           # Express server, API routes, and database setup
├── README.md           # This file
└── public/
    ├── index.html      # Main HTML file
    ├── styles.css      # Advanced CSS styles
    ├── script.js       # JavaScript functionality
    ├── admin.html      # Admin dashboard
    ├── admin-login.html # Admin login page
    ├── login.html      # Member login page
    ├── register.html   # Member registration page
    ├── admin-styles.css # Admin dashboard styles
    └── images/
        └── logo.png    # Academy logo (add your image here)
        └── chairman.jpg # Chairman image (add your image here)
        └── academy.jpg # Academy building image
```

## 🔧 Configuration

All configuration is done via environment variables. See `.env.example` for all available options.

### Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DB_PASSWORD` | Yes | PostgreSQL database password |
| `DB_USER` | No | Database user (default: postgres) |
| `DB_HOST` | No | Database host (default: localhost) |
| `DB_NAME` | No | Database name (default: brilliance_academy) |
| `DB_PORT` | No | Database port (default: 5432) |
| `SESSION_SECRET` | Recommended | Secret for session encryption |
| `ADMIN_USERNAME` | No | Admin username (default: admin) |
| `ADMIN_PASSWORD` | Yes* | Admin account password |
| `NODE_ENV` | No | Environment (development/production) |

*Required for admin access.

### Server Port
Default port is 3000. Change via environment variable:
```bash
PORT=8080 npm start
```

## 📱 Contact Information

- **Phone**: 8501800842
- **Email**: brillianceacademy@gmail.com
- **Instagram**: https://www.instagram.com/brilliance_academy7

## 🔒 Security Features

This project includes several security measures:

1. **Rate Limiting**: Authentication endpoints are rate-limited to prevent brute force attacks
   - Login/Register: 5 attempts per 15 minutes
   - General API: 100 requests per minute

2. **Input Validation**: All user inputs are validated and sanitized
   - Email format validation
   - Password strength requirements (min 8 chars, uppercase, lowercase, numbers)
   - XSS prevention through output encoding

3. **Secure Password Hashing**: bcrypt with 12 rounds

4. **Security Headers**: Helmet.js for HTTP security headers

5. **Session Security**: HttpOnly, SameSite strict cookies

### Password Requirements

User passwords must meet the following criteria:
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number

Admin passwords have the same requirements.

## 🎨 Customization

### Adding Images
1. Replace placeholder images in `public/images/`:
   - `logo.png` - Academy logo
   - `chairman.jpg` - Chairman's photo
   - `academy.jpg` - Academy building photo

### Modifying Colors
Edit CSS variables in `styles.css`:
```css
:root {
    --primary-color: #2c3e50;
    --secondary-color: #3498db;
    --accent-color: #e74c3c;
    /* ... */
}
```

### Adding More Pages
Add new sections to `index.html` and create corresponding routes in `server.js`.

## 📄 License

This project is for MCA Major Project educational purposes.

## 👨‍💻 Developer

Created for BRILLIANCE ACADEMY

---

**Note**: Make sure to add your actual images (logo, chairman photo) to the `public/images/` folder for best results. The website will show placeholder icons if images are not found.
