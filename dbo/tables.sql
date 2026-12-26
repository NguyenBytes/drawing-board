CREATE TABLE squares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  col INTEGER NOT NULL CHECK (col BETWEEN 0 AND 9),
  row INTEGER NOT NULL CHECK (row BETWEEN 0 AND 9),
  color_blob TEXT NOT NULL CHECK (json_valid(color_blob) AND json_type(color_blob) = 'object'),
  date_created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  date_updated TEXT DEFAULT NULL
);

CREATE UNIQUE INDEX squares_coordinates ON squares (col, row);
