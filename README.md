# BanglaBizERP
### Bangladesh SME Cloud ERP System

**Project Status:** Ongoing Development

BanglaBizERP is an ERP software development project focused on helping small and medium-sized businesses in Bangladesh manage their business operations through an integrated digital platform.

The project is being developed with a modern web-based architecture, combining a React frontend, Node.js backend API, and Microsoft SQL Server database.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 19 |
| Frontend Build Tool | Vite |
| Backend | Node.js |
| API Framework | Express.js |
| Database | Microsoft SQL Server |
| Authentication | JSON Web Token (JWT) |
| Password Security | bcryptjs |
| Database Connectivity | MSSQL / msnodesqlv8 |

## Project Structure

```text
BanglaBizERP/
│
├── backend/
│   ├── middleware/
│   ├── routes/
│   ├── db.js
│   ├── server.js
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.js
│
├── Data/                 # Local SQL Server database files
├── .gitignore
└── README.md
```

## Key Business Modules

The project includes ongoing development of:

- User Authentication and Role Management
- Company and Branch Management
- Customer Management
- Supplier Management
- Product and Inventory Management
- Sales Management
- Purchase Management
- Units Management
- Chart of Accounts and Accounting

## Security Features

- JWT-based authentication
- Password hashing using bcryptjs
- Protected API routes
- Parameterized SQL queries
- Environment-based secret management
- Git exclusion of environment files and database files

## Development Status

BanglaBizERP is an actively developing project. Modules, business workflows, database structures, and security features are being implemented and tested progressively.

This repository represents the ongoing source-code development and is not presented as a completed or production-ready ERP product.

## Local Development

### Backend

```bash
cd backend
npm install
node server.js
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The application currently uses a local SQL Server configuration. Database setup and environment configuration are required before running the application.

## Developer

**Mostafa Liaquat Ali**

ERP Implementation | Business Systems | Accounts & Finance | Data Analysis

GitHub: https://github.com/mostafa-erp
