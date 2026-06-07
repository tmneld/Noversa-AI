-- Migration: add expires_at column to file_shares table
ALTER TABLE file_shares
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
