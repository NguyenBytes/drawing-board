-- Preserve the original rows so the conversion can be reviewed.
ALTER TABLE squares RENAME TO squares_legacy;
CREATE TABLE squares (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  x INTEGER NOT NULL CHECK (x BETWEEN 0 AND 9),
  y INTEGER NOT NULL CHECK (y BETWEEN 0 AND 9),
  color_blob TEXT NOT NULL CHECK (json_valid(color_blob) AND json_type(color_blob) = 'array' AND json_array_length(color_blob) = 100),
  date_created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  date_updated TEXT DEFAULT NULL,
  date_deleted TEXT DEFAULT NULL
);

CREATE UNIQUE INDEX squares_tile_coordinates ON squares (x, y);

-- Legacy coordinates are main-canvas pixels. If multiple old marks map to
-- one new cell, keep the most recently updated mark.
WITH RECURSIVE cells(n) AS (
  VALUES (0) UNION ALL SELECT n + 1 FROM cells WHERE n < 99
), ranked AS (
  SELECT x / 100 AS tile_x, y / 100 AS tile_y,
    ((y % 100) / 10) * 10 + (x % 100) / 10 AS cell,
    json_extract(color_blob, '$.color') AS color,
    row_number() OVER (
      PARTITION BY x / 10, y / 10
      ORDER BY coalesce(date_updated, date_created) DESC, id DESC
    ) AS rank
  FROM squares_legacy
  WHERE date_deleted IS NULL AND x BETWEEN 0 AND 999 AND y BETWEEN 0 AND 999
    AND json_type(color_blob, '$.color') = 'text'
), tiles AS (
  SELECT DISTINCT tile_x, tile_y FROM ranked WHERE rank = 1
)
INSERT INTO squares (x, y, color_blob)
SELECT tile_x, tile_y, (
  SELECT json_group_array(color) FROM (
    SELECT ranked.color
    FROM cells
    LEFT JOIN ranked ON ranked.tile_x = tiles.tile_x AND ranked.tile_y = tiles.tile_y
      AND ranked.cell = cells.n AND ranked.rank = 1
    ORDER BY cells.n
  )
)
FROM tiles;
