import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initDb } from './db.js';
import dashboardRoutes from './routes/dashboard.js';
import tripsRoutes from './routes/trips.js';
import ledgerRoutes from './routes/ledger.js';
import fleetRoutes from './routes/fleet.js';
import mastersRoutes from './routes/masters.js';
import reportsRoutes from './routes/reports.js';
import invoicesRoutes from './routes/invoices.js';
import driversRoutes from './routes/drivers.js';
import adminRoutes from './routes/admin.js';
import ulipRoutes from './routes/ulip.js';

initDb();

const app = express();
app.use(cors());
app.use(express.json({ limit: '15mb' }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const podsDir = path.resolve(__dirname, '../data/pods');
if (!fs.existsSync(podsDir)) fs.mkdirSync(podsDir, { recursive: true });
app.use('/uploads/pods', express.static(podsDir));

app.use('/api/dashboard', dashboardRoutes);
app.use('/api/trips', tripsRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/fleet', fleetRoutes);
app.use('/api/masters', mastersRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/invoices', invoicesRoutes);
app.use('/api/drivers', driversRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ulip', ulipRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', service: 'TransSoft Enterprise API' }));

// Serve built React client in production
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`TransSoft Enterprise server running at http://localhost:${PORT}`);
});
