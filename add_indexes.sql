-- Performance indexes for DrycleanApp
-- Run this on the PostgreSQL database to speed up queries
-- Note: CONCURRENTLY cannot run inside a transaction, so no BEGIN/COMMIT

-- Orders: most critical table, queried on every page
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_company_id"
    ON orders (company_id);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_company_id_status"
    ON orders (company_id, status);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_company_id_entry_date"
    ON orders (company_id, entry_date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_company_id_delivery_date"
    ON orders (company_id, delivery_date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_created_at"
    ON orders (created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_orders_cust_id"
    ON orders (cust_id);

-- Customers: filtered by company on every load
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_customers_company_id"
    ON customers (company_id);

-- Products: filtered by company on every load
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_products_company_id"
    ON products (company_id);

-- Service Categories: filtered by company
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_service_categories_company_id"
    ON service_categories (company_id);

-- Order History: scan report filters by updated_at
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_order_history_updated_at"
    ON order_history (updated_at);

-- Settings: filtered by company
CREATE INDEX CONCURRENTLY IF NOT EXISTS "IX_settings_company_id"
    ON settings (company_id);
