# Freelancer Office API Server

A single-file Express + TypeScript + SQLite REST API server for the Freelancer Office application.

## Features

- ✅ Single TypeScript file implementation
- ✅ SQLite database for persistent storage
- ✅ RESTful API endpoints
- ✅ CORS enabled
- ✅ Supports customers, invoices, sellers, and attachments
- ✅ Base64 attachment storage
- ✅ Graceful shutdown
- ✅ Request logging

## Quick Start

### 1. Install Dependencies

```bash
npm install express better-sqlite3 cors
npm install -D @types/express @types/better-sqlite3 @types/cors @types/node tsx typescript
```

Or if you prefer to use the server-package.json:

```bash
cp server-package.json package.json
npm install
```

### 2. Run the Server

**Development mode (with auto-reload):**
```bash
npx tsx server.ts
```

**Or using npm scripts:**
```bash
npm run dev
```

**Production mode:**
```bash
npm run build
npm start
```

The server will start on `http://localhost:3001` by default.

## Configuration

You can configure the server using environment variables:

```bash
PORT=3001 DB_PATH=./data/freelancer.db npx tsx server.ts
```

- `PORT`: Server port (default: 3001)
- `DB_PATH`: SQLite database file path (default: ./data/freelancer.db)

## API Endpoints

### Health Check
- `GET /health` - Server health check

### Customers
- `GET /api/customers` - Get all customers
- `GET /api/customers/:id` - Get customer by ID
- `PUT /api/customers/:id` - Create/update customer
- `DELETE /api/customers/:id` - Delete customer

### Invoices
- `GET /api/invoices` - Get all invoices
- `GET /api/invoices/ids` - Get all invoice IDs
- `GET /api/invoices/:id` - Get invoice by ID
- `PUT /api/invoices/:id` - Create/update invoice
- `DELETE /api/invoices/:id` - Delete invoice (and its attachments)

### Seller Data (MyData)
- `GET /api/mydata/:id` - Get seller data
- `PUT /api/mydata/:id` - Create/update seller data

### Attachments
- `GET /api/attachments` - Get all attachments
- `GET /api/attachments/:id` - Get attachment by ID
- `PUT /api/attachments/:id` - Create/update attachment (base64 encoded)
- `DELETE /api/attachments/:id` - Delete attachment

## Example Usage

### Create a Customer
```bash
curl -X PUT http://localhost:3001/api/customers/customer-123 \
  -H "Content-Type: application/json" \
  -d '{
    "id": "customer-123",
    "name": "John Doe",
    "email": "john@example.com"
  }'
```

### Get All Customers
```bash
curl http://localhost:3001/api/customers
```

### Create an Invoice
```bash
curl -X PUT http://localhost:3001/api/invoices/inv-001 \
  -H "Content-Type: application/json" \
  -d '{
    "id": "inv-001",
    "customerId": "customer-123",
    "amount": 1000,
    "date": "2026-02-25"
  }'
```

### Upload Attachment (base64)
```bash
curl -X PUT http://localhost:3001/api/attachments/att-001 \
  -H "Content-Type: application/json" \
  -d '{
    "data": "SGVsbG8gV29ybGQh"
  }'
```

## Database Schema

The server automatically creates four tables:

- **customers**: Stores customer data as JSON
- **invoices**: Stores invoice data as JSON
- **sellers**: Stores seller/mydata as JSON
- **attachments**: Stores base64-encoded attachment data

All tables include:
- `id` (PRIMARY KEY)
- `data` (JSON or base64 string)
- `created_at` (timestamp)
- `updated_at` (timestamp)

## Connecting from Frontend

Update your frontend to use the WebServiceStorage:

```typescript
import { WebServiceStorage } from '@/lib/webServiceStorage';
import { setStorage } from '@/lib/storage';

// Initialize with the API server URL
const storage = new WebServiceStorage('http://localhost:3001/api');
setStorage(storage);
```

## Production Deployment

1. Build the server:
   ```bash
   npm run build
   ```

2. Set environment variables:
   ```bash
   export PORT=3001
   export DB_PATH=/var/data/freelancer.db
   ```

3. Run with a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start dist/server.js --name freelancer-api
   ```

## Development Tips

- The database file is created in `./data/freelancer.db` by default
- SQLite WAL mode is enabled for better concurrency
- JSON is stored as text in the database for simplicity
- Attachments are stored as base64 strings
- CORS is enabled for all origins (configure as needed for production)

## Notes

- This is a single-file implementation for simplicity
- For production, consider:
  - Adding authentication/authorization
  - Rate limiting
  - Input validation and sanitization
  - Proper error logging
  - Database backups
  - CORS configuration for specific origins
  - HTTPS/TLS support
  - Clustering for high availability

## License

MIT
