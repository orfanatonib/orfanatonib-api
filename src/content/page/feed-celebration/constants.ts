export const FEED_CELEBRATION_ROUTE = "feed-sections";

export const FEED_CELEBRATION_MESSAGES = {
  SECTION_NOT_FOUND: "Publicação não encontrada.",
} as const;

/** Código de erro do MySQL para violação de índice único. */
export const MYSQL_DUPLICATE_ENTRY_CODE = "ER_DUP_ENTRY";

export const FEED_CELEBRATION_UNIQUE_INDEX =
  "UQ_image_section_celebrations_section_user";

export const CELEBRATION_MAX_ATTEMPTS = 4;
