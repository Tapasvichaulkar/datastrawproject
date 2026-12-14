# Smart Roster Management System

A web-based roster management application developed as part of the DataStraw Tech Internship Assessment.

The system helps operations managers manage employees, brands, processes, operational pods, working rules, employee availability, and monthly rosters. It also identifies scheduling conflicts and coverage gaps.

## Features

- Employee management
- Brand management
- Process management
- Operational pod and pod lead management
- Employee-to-brand and process assignments
- Configurable working rules
- Weekly offs, public holidays, planned leaves, and comp-offs
- Monthly roster management and generation
- Company-wide and individual roster views
- Scheduling conflict detection
- Coverage validation
- Manual roster editing

## Technology Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- Lucide React

### Backend
- Node.js
- Express.js
- MongoDB
- Mongoose

## Project Structure

```text
smartroster/
│
├── frontend/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── README.md
│
├── backend/
│   ├── config/
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   ├── server.js
│   ├── package.json
│   └── README.md
│
├── README.md
└── .gitignore
```

## Installation and Setup

### Prerequisites
- Node.js
- npm
- MongoDB

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd smartroster
```

### 2. Setup Backend

```bash
cd backend
npm install
```

Create a `.env` file in the backend directory:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
```

Start the backend:

```bash
npm start
```

### 3. Setup Frontend

Open another terminal:

```bash
cd frontend
npm install
```

Start the frontend:

```bash
npm run dev
```

Open:

http://localhost:3000

## Sample Data

The application supports multiple employees, brands, processes, and operational pods. Sample data can be added through the application to demonstrate different staffing patterns and scheduling requirements.

## Scheduling and Validation

The system considers employee assignments, working rules, weekly offs, public holidays, planned leaves, comp-offs, and minimum staffing requirements.

It identifies coverage gaps and scheduling conflicts so that operations managers can review and resolve issues before finalizing a roster.

## Assignment Information

**Assessment:** DataStraw Tech Internship  
**Project:** Smart Roster Management System  
**Developer:** Tapasvi Prabhakar Chaulkar
**GitHub:** https://github.com/Tapasvichaulkar/datastrawproject/
**LinkedIn:** https://www.linkedin.com/in/tapasvichaulkar/
link:https://smartroaster1.vercel.app/



## Design Decisions and Technical Approach

### 1. How did you model employees, brands, processes, pods, and their relationships?

I used MongoDB with separate Mongoose models for Employees, Brands, Processes, Pods, and Assignments.

Assignments connect employees with brands, processes, and operational pods. This allows employees to work across multiple brands and processes without duplicating employee records.

### 2. How does your system generate a roster and determine whether it satisfies the required constraints?

The roster logic considers employee assignments, working rules, weekly offs, holidays, leaves, and coverage requirements.

After preparing a roster, validation checks whether the required employees are available and whether each brand and process has sufficient coverage.

### 3. How did you handle the difference between single-resource brands and brands with multiple employees?

The assignment structure supports both cases.

For single-resource brands, one employee can be assigned to all required processes. For multi-resource brands, different employees can be assigned to separate processes, and multiple employees can also share a process.

### 4. What happens when an employee manages all processes for a brand but is unavailable on a required working day?

The validation system identifies the missing coverage and flags the affected brand and process. The operations manager can review the issue and make a manual assignment or availability adjustment.

### 5. How does your system handle conflicting requirements or insufficient staffing?

The system validates employee availability and process coverage. When requirements cannot be satisfied, it identifies the affected schedule and highlights the conflict instead of silently treating the roster as valid.

### 6. Which parts of the process did you automate, and which did you leave under human control? Why?

Employee, brand, process, and assignment management are handled through the application.

Roster preparation and validation are assisted by the system. Operations managers retain control over manual changes and final roster decisions because operational requirements may change.

### 7. If the company doubled its team and brand count, what would you change about your solution?

I would improve database indexing, optimize API queries, introduce pagination, and separate complex scheduling and validation logic into dedicated services. I would also consider background jobs for generating larger monthly rosters.

### 8. If you had one additional week to work on this, what would you improve first?

I would improve roster generation and optimization, introduce fair weekly-off distribution, add backup employee recommendations, and improve roster export and approval workflows.

