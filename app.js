require('dotenv').config();
const express = require("express");
const mongoose = require('mongoose');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const app = express();
const path = require('path');


const connectDB = require('./config/db');
const Student = require('./models/Student');
const studentRoutes = require('./routes/studentRoutes');
const authRoutes = require('./routes/authRoutes');

const PORT = process.env.PORT || 3000;

const logRequests = require('./middleware/logger');
const authMiddleware = require('./middleware/authMiddleware');
const errorHandler = require('./middleware/errorHandler');

app.use(helmet());
app.use(compression());
app.set('view engine', 'ejs');
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(logRequests);

const apiLimiter = rateLimit({
       windowMs:15* 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
        message: 'Too many requests. Please try again later.'
    }
});

const school = {
    name: 'PSU Bayambang',
    system: 'Student Management System',
    established: 2026
};

// Student shown on the home page and the dashboard
const featuredStudent = {
    name: 'Juan Dela Cruz',
    course: 'BSIT',
    year: 1
};

app.get('/', (req, res) => {
    res.render("index", { school, student: featuredStudent });
});

// Must stay ABOVE app.use('/students', ...), otherwise "view" is read as an id.
app.get('/students/view', async (req, res, next) => {
    try {
        const students = await Student.find().lean();
        res.render('students', { school, students });
    } catch (error) {
        next(error);
    }
});

app.get('/dashboard', async (req, res, next) => {
    try {
        const totalStudents = await Student.countDocuments();
        res.render("dashboard", { school, student: featuredStudent, totalStudents });
    } catch (error) {
        next(error);
    }
});

app.get('/about', (req, res) => {
    res.send('This is about page.');
});

app.get('/contact', (req, res) => {
    res.send('This is contact page.');
});

app.get('/courses', async (req, res, next) => {
    try {
        const courses = await Student.distinct('course');
        res.json(courses);
    } catch (error) {
        next(error);
    }
});

app.get('/test-error', (req, res, next) => {
    next(new Error('Test Error'));
});

app.get('/test-db', (req, res) => {
    const connected = mongoose.connection.readyState === 1;
    res.status(connected ? 200 : 503).json({
        database: mongoose.connection.name || null, connected
    });
});

// Public health-check endpoint (before the protected routes)
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'OK',
        message: 'Student Management API is running.'
    });
});

// Public demonstration token endpoint
app.use('/auth', authRoutes);

// Rate limiting first, then the JWT check, then the student routes
app.use('/students', apiLimiter, authMiddleware, studentRoutes);

app.use(errorHandler);

const startServer = async () => {
    try {
        await connectDB();
        await Student.init(); // Wait for the unique indexes.
        app.listen(PORT, () => {
            console.log("Student Management System is Running!");
            console.log(`Server running at http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Startup failed:', error.message);
        process.exit(1);
    }
};

startServer();