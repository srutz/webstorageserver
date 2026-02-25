#!/usr/bin/env node
/**
 * Freelancer Office API Server
 * 
 * A simple Express + TypeScript + SQLite REST API server
 * that provides storage for customers, invoices, sellers, and attachments.
 * 
 * Usage:
 *   npm install express better-sqlite3 cors
 *   npm install -D @types/express @types/better-sqlite3 @types/cors tsx
 *   npx tsx server.ts
 * 
 * Or compile and run:
 *   npx tsc server.ts && node server.js
 */

import express, { Request, Response, NextFunction } from 'express';
import Database from 'better-sqlite3';
import cors from 'cors';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

// Types matching the frontend schema
interface Customer {
  id: string;
  [key: string]: any;
}

interface Invoice {
  id: string;
  attachments?: Array<{ attachmentId?: string }>;
  [key: string]: any;
}

interface Seller {
  id: string;
  [key: string]: any;
}

interface AttachmentData {
  id: string;
  data: string; // base64 encoded
}

// Configuration
const PORT = process.env.PORT || 3001;
const DB_PATH = process.env.DB_PATH || './data/freelancer.db';
const DATA_DIR = './data';

// Ensure data directory exists
if (!existsSync(DATA_DIR)) {
  mkdirSync(DATA_DIR, { recursive: true });
}

// Initialize SQLite database
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL'); // Better concurrency

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS sellers (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE INDEX IF NOT EXISTS idx_customers_id ON customers(id);
  CREATE INDEX IF NOT EXISTS idx_invoices_id ON invoices(id);
  CREATE INDEX IF NOT EXISTS idx_attachments_id ON attachments(id);
`);

// Prepared statements for better performance
const statements = {
  // Customers
  getCustomer: db.prepare('SELECT data FROM customers WHERE id = ?'),
  getAllCustomers: db.prepare('SELECT data FROM customers'),
  setCustomer: db.prepare(`
    INSERT INTO customers (id, data, updated_at) 
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET data = ?, updated_at = CURRENT_TIMESTAMP
  `),
  deleteCustomer: db.prepare('DELETE FROM customers WHERE id = ?'),

  // Invoices
  getInvoice: db.prepare('SELECT data FROM invoices WHERE id = ?'),
  getAllInvoices: db.prepare('SELECT data FROM invoices'),
  getAllInvoiceIds: db.prepare('SELECT id FROM invoices'),
  setInvoice: db.prepare(`
    INSERT INTO invoices (id, data, updated_at) 
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET data = ?, updated_at = CURRENT_TIMESTAMP
  `),
  deleteInvoice: db.prepare('DELETE FROM invoices WHERE id = ?'),

  // Sellers (MyData)
  getSeller: db.prepare('SELECT data FROM sellers WHERE id = ?'),
  setSeller: db.prepare(`
    INSERT INTO sellers (id, data, updated_at) 
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET data = ?, updated_at = CURRENT_TIMESTAMP
  `),

  // Attachments
  getAttachment: db.prepare('SELECT data FROM attachments WHERE id = ?'),
  getAllAttachments: db.prepare('SELECT id, data FROM attachments'),
  setAttachment: db.prepare(`
    INSERT INTO attachments (id, data, updated_at) 
    VALUES (?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(id) DO UPDATE SET data = ?, updated_at = CURRENT_TIMESTAMP
  `),
  deleteAttachment: db.prepare('DELETE FROM attachments WHERE id = ?'),
};

// Initialize Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' })); // Support large attachments
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Error handler middleware
const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// =============================================================================
// CUSTOMERS ENDPOINTS
// =============================================================================

// Get all customers
app.get('/api/customers', asyncHandler(async (req: Request, res: Response) => {
  const rows = statements.getAllCustomers.all() as Array<{ data: string }>;
  const customers = rows.map(row => JSON.parse(row.data));
  res.json(customers);
}));

// Get customer by ID
app.get('/api/customers/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const row = statements.getCustomer.get(id) as { data: string } | undefined;
  
  if (!row) {
    return res.status(404).json({ error: 'Customer not found' });
  }
  
  res.json(JSON.parse(row.data));
}));

// Create/Update customer
app.put('/api/customers/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const customer = { ...req.body, id };
  const data = JSON.stringify(customer);
  
  statements.setCustomer.run(id, data, data);
  res.json({ success: true, id });
}));

// Delete customer
app.delete('/api/customers/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  statements.deleteCustomer.run(id);
  res.json({ success: true, id });
}));

// =============================================================================
// INVOICES ENDPOINTS
// =============================================================================

// Get all invoices
app.get('/api/invoices', asyncHandler(async (req: Request, res: Response) => {
  const rows = statements.getAllInvoices.all() as Array<{ data: string }>;
  const invoices = rows.map(row => JSON.parse(row.data));
  res.json(invoices);
}));

// Get all invoice IDs
app.get('/api/invoices/ids', asyncHandler(async (req: Request, res: Response) => {
  const rows = statements.getAllInvoiceIds.all() as Array<{ id: string }>;
  const ids = rows.map(row => row.id);
  res.json(ids);
}));

// Get invoice by ID
app.get('/api/invoices/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const row = statements.getInvoice.get(id) as { data: string } | undefined;
  
  if (!row) {
    return res.status(404).json({ error: 'Invoice not found' });
  }
  
  res.json(JSON.parse(row.data));
}));

// Create/Update invoice
app.put('/api/invoices/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const invoice = { ...req.body, id };
  const data = JSON.stringify(invoice);
  
  statements.setInvoice.run(id, data, data);
  res.json({ success: true, id });
}));

// Delete invoice (and its attachments)
app.delete('/api/invoices/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  
  // Get invoice to find attachments
  const row = statements.getInvoice.get(id) as { data: string } | undefined;
  if (row) {
    const invoice: Invoice = JSON.parse(row.data);
    const attachmentIds = invoice.attachments?.map(a => a.attachmentId).filter(Boolean) || [];
    
    // Delete attachments
    for (const attachmentId of attachmentIds) {
      statements.deleteAttachment.run(attachmentId);
    }
  }
  
  // Delete invoice
  statements.deleteInvoice.run(id);
  res.json({ success: true, id });
}));

// =============================================================================
// SELLER (MyData) ENDPOINTS
// =============================================================================

// Get seller data
app.get('/api/mydata/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const row = statements.getSeller.get(id) as { data: string } | undefined;
  
  if (!row) {
    return res.status(404).json({ error: 'Seller data not found' });
  }
  
  res.json(JSON.parse(row.data));
}));

// Create/Update seller data
app.put('/api/mydata/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const seller = { ...req.body, id };
  const data = JSON.stringify(seller);
  
  statements.setSeller.run(id, data, data);
  res.json({ success: true, id });
}));

// =============================================================================
// ATTACHMENTS ENDPOINTS
// =============================================================================

// Get all attachments (returns full data including base64)
app.get('/api/attachments', asyncHandler(async (req: Request, res: Response) => {
  const rows = statements.getAllAttachments.all() as Array<{ id: string; data: string }>;
  const attachments = rows.map(row => ({
    id: row.id,
    data: row.data
  }));
  res.json(attachments);
}));

// Get attachment by ID
app.get('/api/attachments/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const row = statements.getAttachment.get(id) as { data: string } | undefined;
  
  if (!row) {
    return res.status(404).json({ error: 'Attachment not found' });
  }
  
  res.json({ id, data: row.data });
}));

// Create/Update attachment
app.put('/api/attachments/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { data } = req.body;
  
  if (!data) {
    return res.status(400).json({ error: 'Data is required' });
  }
  
  statements.setAttachment.run(id, data, data);
  res.json({ success: true, id });
}));

// Delete attachment
app.delete('/api/attachments/:id', asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  statements.deleteAttachment.run(id);
  res.json({ success: true, id });
}));

// =============================================================================
// ERROR HANDLING
// =============================================================================

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

// Global error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});

// =============================================================================
// SERVER STARTUP & CLEANUP
// =============================================================================

// Graceful shutdown
const gracefulShutdown = () => {
  console.log('\nShutting down gracefully...');
  db.close();
  process.exit(0);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Start server
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════╗
║  Freelancer Office API Server                    ║
╚══════════════════════════════════════════════════╝

  🚀 Server running on: http://localhost:${PORT}
  🗄️  Database: ${DB_PATH}
  📅 Started: ${new Date().toISOString()}

  Available endpoints:
    GET    /health
    GET    /api/customers
    GET    /api/customers/:id
    PUT    /api/customers/:id
    DELETE /api/customers/:id
    GET    /api/invoices
    GET    /api/invoices/ids
    GET    /api/invoices/:id
    PUT    /api/invoices/:id
    DELETE /api/invoices/:id
    GET    /api/mydata/:id
    PUT    /api/mydata/:id
    GET    /api/attachments
    GET    /api/attachments/:id
    PUT    /api/attachments/:id
    DELETE /api/attachments/:id

  Press Ctrl+C to stop
`);
});
