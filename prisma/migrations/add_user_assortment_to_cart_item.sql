-- Migration: Add userAssortmentId to CartItem
-- Date: 2026-01-15

-- Add userAssortmentId column to cart_items table
ALTER TABLE cart_items ADD COLUMN userAssortmentId TEXT;

-- Create index for better query performance
CREATE INDEX IF NOT EXISTS cart_items_userAssortmentId_idx ON cart_items(userAssortmentId);
