-- Apply to an existing squares table before deploying the D1 writer.
CREATE UNIQUE INDEX IF NOT EXISTS squares_coordinates ON squares (x, y);
