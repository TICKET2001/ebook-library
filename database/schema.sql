CREATE DATABASE IF NOT EXISTS ebook_library
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE ebook_library;

CREATE TABLE IF NOT EXISTS books (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(255) NOT NULL DEFAULT '未知作者',
  category VARCHAR(80) NOT NULL DEFAULT '未分类',
  description TEXT NULL,
  format VARCHAR(10) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL,
  converted_filename VARCHAR(255) NULL,
  cover_filename VARCHAR(255) NULL,
  mime_type VARCHAR(120) NOT NULL DEFAULT 'application/octet-stream',
  file_size BIGINT UNSIGNED NOT NULL,
  file_hash CHAR(64) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_books_file_hash (file_hash),
  KEY idx_books_title (title),
  KEY idx_books_author (author),
  KEY idx_books_category (category),
  KEY idx_books_created_at (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS favorites (
  book_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (book_id),
  KEY idx_favorites_created_at (created_at),
  CONSTRAINT fk_favorites_book
    FOREIGN KEY (book_id) REFERENCES books (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reading_progress (
  book_id BIGINT UNSIGNED NOT NULL,
  location_type ENUM('scroll', 'epub_cfi', 'mobi_scroll', 'pdf_scroll') NOT NULL DEFAULT 'scroll',
  location LONGTEXT NULL,
  percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  current_chapter VARCHAR(255) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (book_id),
  KEY idx_progress_updated_at (updated_at),
  CONSTRAINT fk_progress_book
    FOREIGN KEY (book_id) REFERENCES books (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_progress_percentage
    CHECK (percentage >= 0 AND percentage <= 100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reading_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  book_id BIGINT UNSIGNED NOT NULL,
  last_chapter VARCHAR(255) NULL,
  last_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  first_read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_read_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_history_book (book_id),
  KEY idx_history_last_read (last_read_at),
  CONSTRAINT fk_history_book
    FOREIGN KEY (book_id) REFERENCES books (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_history_percentage
    CHECK (last_percentage >= 0 AND last_percentage <= 100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookmarks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  book_id BIGINT UNSIGNED NOT NULL,
  location_type ENUM('scroll', 'epub_cfi', 'mobi_scroll', 'pdf_scroll') NOT NULL DEFAULT 'scroll',
  location LONGTEXT NULL,
  percentage DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  chapter VARCHAR(255) NULL,
  excerpt VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_bookmarks_book_created (book_id, created_at),
  CONSTRAINT fk_bookmarks_book
    FOREIGN KEY (book_id) REFERENCES books (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT chk_bookmarks_percentage
    CHECK (percentage >= 0 AND percentage <= 100)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS reading_settings (
  id TINYINT UNSIGNED NOT NULL DEFAULT 1,
  theme ENUM('paper', 'sepia', 'night', 'mist') NOT NULL DEFAULT 'paper',
  font_family ENUM('serif', 'sans', 'kai') NOT NULL DEFAULT 'serif',
  font_size TINYINT UNSIGNED NOT NULL DEFAULT 19,
  line_height DECIMAL(3, 1) NOT NULL DEFAULT 1.9,
  page_width SMALLINT UNSIGNED NOT NULL DEFAULT 760,
  text_color CHAR(7) NOT NULL DEFAULT '#2d332f',
  background_color CHAR(7) NOT NULL DEFAULT '#f5f1e7',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  CONSTRAINT chk_settings_singleton CHECK (id = 1)
) ENGINE=InnoDB;

INSERT INTO reading_settings (
  id, theme, font_family, font_size, line_height, page_width, text_color, background_color
) VALUES (
  1, 'paper', 'serif', 19, 1.9, 760, '#2d332f', '#f5f1e7'
)
ON DUPLICATE KEY UPDATE id = VALUES(id);
