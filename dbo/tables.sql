CREATE TABLE squares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  x INTEGER NOT NULL CHECK (x BETWEEN 0 AND 9),
  y INTEGER NOT NULL CHECK (y BETWEEN 0 AND 9),
  color_blob TEXT NOT NULL CHECK (json_valid(color_blob) AND json_type(color_blob) = 'array' AND json_array_length(color_blob) = 100),
  date_created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  date_updated TEXT DEFAULT NULL,
  date_deleted TEXT DEFAULT NULL
);

CREATE UNIQUE INDEX squares_coordinates ON squares (x, y);
