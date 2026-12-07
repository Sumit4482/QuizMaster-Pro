# QuizMaster Pro
**Industry-Level Multiplayer Quiz Platform**

## 🚀 Quick Start

**Stack:** Next.js 14 · Express + Socket.IO · Prisma on **MongoDB** · Redis (optional, caching)

### Option A: Docker
```bash
docker compose up --build
```
Frontend on http://localhost:3000, API on http://localhost:3001 (Swagger at `/api-docs`). The backend container
syncs the schema to MongoDB on start. Seed demo data once:
```bash
docker compose exec backend npx prisma db seed
```

### Option B: Local
Prerequisites: Node 20+, MongoDB 6+ (as a single-node replica set), Redis (optional).
```bash
# MongoDB as a replica set (one-time init)
mongod --replSet rs0 --dbpath ./.data/mongo &
mongosh --eval 'rs.initiate()'

# Backend
cd backend
cp .env.example .env        # adjust DATABASE_URL if needed
npm install
npm run db:push             # create collections and indexes
npm run db:seed             # demo users, categories, questions
npm run dev                 # http://localhost:3001

# Frontend (second terminal)
cd frontend
npm install
npm run dev                 # http://localhost:3000
```

### Demo accounts (from the seed)
| Role   | Email                   | Password    |
|--------|-------------------------|-------------|
| Admin  | admin@quizmaster.pro    | Admin123!   |
| Host   | host@quizmaster.pro     | Host123!    |
| Player | player@quizmaster.pro   | Player123!  |

### AI question generation (optional)
Set `GOOGLE_API_KEY` in `backend/.env` (or as an environment variable for Docker). Without it the AI endpoint
returns a clear "not configured" error and everything else works.

### Tests
```bash
cd backend && npm run test:unit
```

## 🏗️ Project Structure

```
QuizMaster-Pro/
├── backend/              # Express + Socket.IO + Prisma (MongoDB), TypeScript
│   ├── prisma/           # schema.prisma + seed.ts
│   └── src/              # routes, controllers, services, sockets, utils
├── frontend/             # Next.js 14 + Tailwind + Zustand
├── screenshots/          # UI screenshots
└── docker-compose.yml    # MongoDB (replica set) + Redis + backend + frontend
```

## 📸 Screenshots

| | | | |
|--|--|--|--|
| [![](screenshots/image%20(18).png)](screenshots/image%20(18).png) | [![](screenshots/image%20(19).png)](screenshots/image%20(19).png) | [![](screenshots/image%20(20).png)](screenshots/image%20(20).png) | [![](screenshots/image%20(21).png)](screenshots/image%20(21).png) |
| [![](screenshots/image%20(22).png)](screenshots/image%20(22).png) | [![](screenshots/image%20(23).png)](screenshots/image%20(23).png) | [![](screenshots/image%20(24).png)](screenshots/image%20(24).png) | [![](screenshots/image%20(25).png)](screenshots/image%20(25).png) |
| [![](screenshots/image%20(26).png)](screenshots/image%20(26).png) | [![](screenshots/image%20(27).png)](screenshots/image%20(27).png) | [![](screenshots/image%20(28).png)](screenshots/image%20(28).png) | [![](screenshots/image%20(29).png)](screenshots/image%20(29).png) |
| [![](screenshots/image%20(30).png)](screenshots/image%20(30).png) | [![](screenshots/image%20(31).png)](screenshots/image%20(31).png) | [![](screenshots/image%20(32).png)](screenshots/image%20(32).png) | [![](screenshots/image%20(33).png)](screenshots/image%20(33).png) |
| [![](screenshots/image%20(34).png)](screenshots/image%20(34).png) | [![](screenshots/image%20(35).png)](screenshots/image%20(35).png) | [![](screenshots/image%20(36).png)](screenshots/image%20(36).png) | [![](screenshots/image%20(37).png)](screenshots/image%20(37).png) |
| [![](screenshots/image%20(38).png)](screenshots/image%20(38).png) | [![](screenshots/image%20(39).png)](screenshots/image%20(39).png) | [![](screenshots/image%20(40).png)](screenshots/image%20(40).png) | [![](screenshots/image%20(41).png)](screenshots/image%20(41).png) |
| [![](screenshots/image%20(42).png)](screenshots/image%20(42).png) | [![](screenshots/image%20(43).png)](screenshots/image%20(43).png) |

*Click any screenshot to open full size.*

---

## 📊 Current Status
**Phase 1.3**: ✅ Single-Player Quiz System - Simple & Fun!

**What Players Can Do Right Now:**
- 🎯 **Play Quiz Alone**: Choose categories or random mix
- 📊 **View Performance**: Track your quiz history and stats
- 🎮 **Instant Play**: From login to quiz in under 30 seconds

**Coming Soon:**
- ⚔️ **1 vs 1 Battles**: Challenge other players
- 👥 **Quiz Rooms**: Multiplayer quiz parties

## ⚡ Quick Start

Run the automated setup script:
```bash
chmod +x setup.sh
./setup.sh
```

Or manually:
```bash
# 1. Start Docker services
docker-compose up -d

# 2. Setup backend
cd backend
npm install
npm run db:generate
npm run db:migrate
npm run dev

# 3. Setup frontend (new terminal)
cd frontend
npm install
npm run dev
```

**Open your browser:**
- 🌐 Frontend: http://localhost:3000
- 🔧 Backend API: http://localhost:3001
- ❤️ Health Check: http://localhost:3001/health

## 🔧 Development Commands

```bash
# Backend
cd backend
npm run dev          # Start development server
npm run build        # Build for production
npm run test         # Run tests
npm run db:migrate   # Run database migrations

# Frontend  
cd frontend
npm run dev          # Start development server
npm run build        # Build for production
npm run test         # Run tests
npm run lint         # Run linting

# Docker
docker-compose up -d    # Start all services
docker-compose down     # Stop all services
docker-compose logs     # View logs
```

## 🛡️ Security Features
- bcrypt password hashing (12+ rounds)
- JWT with refresh tokens
- Input validation and sanitization
- CORS configuration
- Security headers
- Rate limiting preparation

## 📚 Documentation
- [Phase Implementation Plan](./Phase-1.1-Implementation-Plan.md)
- [Technical Specifications](./Phase-1.1-Instructions.md)
- [Development Phases](./QuizMaster-Pro-Phases.md)
