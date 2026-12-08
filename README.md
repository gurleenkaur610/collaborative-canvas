# 🎨 Real-Time Collaborative Canvas
## 🚀 Live Demo

- **Live Application:** https://collaborative-canvas-seven-sigma.vercel.app/
- **Backend Health:** https://collaborative-canvas-api.onrender.com/health
- **GitHub Repository:** https://github.com/gurleenkaur610/collaborative-canvas

Open the application in two browser windows to experience real-time collaboration.

A real-time collaborative drawing platform that allows multiple users to draw together in shared rooms, with synchronized drawing actions, undo/redo functionality, persistent storage, and horizontally scalable WebSocket communication.

## 🖥️ Application Preview

![Collaborative Canvas - Main Interface](screenshots/canvas-main.webp)

## 🚀 Tech Stack

**Frontend**
- React
- TypeScript
- Vite
- Socket.IO Client

**Backend**
- Node.js
- Fastify
- Socket.IO

**Database & Scaling**
- PostgreSQL
- Redis
- Socket.IO Redis Adapter

**Performance Testing**
- Artillery

## ✨ Features

- Real-time collaborative freehand drawing
- Multiple independent drawing rooms
- Live synchronization across connected users
- Drawing color and brush-size controls
- Undo and redo functionality
- Clear canvas functionality
- PostgreSQL-based drawing persistence
- Drawing history restoration after refresh
- Redis-based cross-server communication
- Support for multiple backend instances
- Drawing latency measurement
- Input validation and error handling
- Client reconnection and drawing recovery

## 🏗️ System Architecture

```text
             React + TypeScript
                  Frontend
                     |
                  Socket.IO
                     |
              Node.js Backend
                /          \
               /            \
        PostgreSQL          Redis
         Database           Pub/Sub
                               |
                         Socket.IO
                           Adapter
                               |
                      Backend Instances
```

## 📊 Performance & Load Testing

Load testing was performed using Artillery with simulated Socket.IO clients.

### 200 Virtual User Test

| Metric | Result |
|---|---:|
| Virtual users created | 200 |
| Virtual users completed | 200 |
| Failed users | 0 |
| Socket.IO emits | 400 |
| Mean emit response time | 0.2 ms |
| Median emit response time | 0.2 ms |
| 95th percentile | 0.4 ms |
| 99th percentile | 0.7 ms |
| Maximum emit response time | 2 ms |
| Total test duration | 23 seconds |

### Test Environment

- Local development environment
- Dell Latitude 5420
- PostgreSQL and Redis running locally
- Artillery targeting backend port 3001

**Important:** These are local simulated-client results. Artillery's Socket.IO emit response time is not the same as end-to-end drawing latency or real-world network latency.

The 200-user test completed without failed virtual users, and the laptop remained responsive.

## 🧪 Additional Testing

The application was also tested for:

- Cross-server drawing synchronization
- Room isolation
- Undo/redo synchronization
- Drawing persistence after refresh
- Clear canvas synchronization
- Reconnection and history recovery
- Multiple simultaneous browser sessions

## 💻 Project Goal

To build a scalable real-time collaborative drawing system using event-driven communication, persistent storage, and Redis-based horizontal scaling.

## 👩‍💻 Developer

**Gurleen Kaur**

GitHub: [github.com/gurleenkaur610](https://github.com/gurleenkaur610)

---

⭐ If you find this project interesting, feel free to explore the repository!

## Production Readiness

### Health Monitoring
The backend provides a health endpoint:

GET /health

It checks PostgreSQL and Redis connectivity.
- HTTP 200: Both services are connected.
- HTTP 503: One or more services are unavailable.

### Graceful Shutdown
The backend handles SIGINT and SIGTERM signals. It disconnects connected users and closes the Fastify server, Redis clients, and PostgreSQL connection pool.

### Environment Configuration
Configure the following variables in the backend environment:

| Variable | Purpose |
|---|---|
| PORT | Backend server port |
| FRONTEND_URL | Allowed frontend origin |
| REDIS_URL | Redis connection URL |
| DB_HOST | PostgreSQL host |
| DB_PORT | PostgreSQL port |
| DB_NAME | Database name |
| DB_USER | Database username |
| DB_PASSWORD | Database password |

Never commit `.env` files or expose credentials in the repository.

### Deployment

The application is deployed using the following services:

| Component | Hosting Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| PostgreSQL | Neon |
| Redis | Upstash |

The frontend connects to the deployed backend using the `VITE_SERVER_URL` environment variable.

The backend uses environment variables for database, Redis, and frontend configuration.

The backend health endpoint can be used to verify PostgreSQL and Redis connectivity.

**Note:** The Render free-tier service may sleep after inactivity, so the first request after a period of inactivity can take longer.