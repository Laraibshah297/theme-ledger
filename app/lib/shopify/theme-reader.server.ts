import type { ThemeFile } from "~/lib/scanner";

export interface ShopifyThemeSummary {
  id: string;
  name: string;
  role: "main" | "unpublished" | "demo";
  updatedAt: string;
}

export interface ShopifyAdminGraphQLClient {
  graphql: (
    query: string,
    options?: { variables?: Record<string, unknown> },
  ) => Promise<{ json: () => Promise<{ data?: unknown; errors?: unknown[] }> }>;
}

const LIST_THEMES_QUERY = `#graphql
  query ThemeLedgerListThemes {
    themes(first: 25) {
      nodes {
        id
        name
        role
        updatedAt
      }
    }
  }
`;

const READ_THEME_FILES_QUERY = `#graphql
  query ThemeLedgerReadThemeFiles($themeId: ID!, $filenames: [String!], $after: String) {
    theme(id: $themeId) {
      id
      name
      role
      files(first: 50, filenames: $filenames, after: $after) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          filename
          body {
            ... on OnlineStoreThemeFileBodyText {
              content
            }
          }
        }
      }
    }
  }
`;

/**
 * Read-only Shopify Admin API theme reader (requires only `read_themes` scope).
 * Never mutates live or unpublished themes.
 */
export async function listShopThemes(
  admin: ShopifyAdminGraphQLClient,
): Promise<ShopifyThemeSummary[]> {
  const response = await admin.graphql(LIST_THEMES_QUERY);
  const payload = (await response.json()) as {
    data?: {
      themes?: {
        nodes: Array<{
          id: string;
          name: string;
          role: string;
          updatedAt: string;
        }>;
      };
    };
    errors?: unknown[];
  };

  if (payload.errors?.length) {
    throw new Error(`Shopify GraphQL error listing themes: ${JSON.stringify(payload.errors)}`);
  }

  return (payload.data?.themes?.nodes ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    role: normalizeThemeRole(t.role),
    updatedAt: t.updatedAt,
  }));
}

/**
 * Fetches text-based theme files (Liquid, JS, CSS, JSON) for a given theme ID.
 * Strictly read-only.
 */
export async function readThemeTextFiles(
  admin: ShopifyAdminGraphQLClient,
  themeId: string,
  filenames?: string[],
): Promise<ThemeFile[]> {
  const files: ThemeFile[] = [];
  let after: string | null = null;
  let hasNextPage = true;

  while (hasNextPage) {
    const response = await admin.graphql(READ_THEME_FILES_QUERY, {
      variables: { themeId, filenames, after },
    });
    const payload = (await response.json()) as {
      data?: {
        theme?: {
          files?: {
            pageInfo: { hasNextPage: boolean; endCursor: string | null };
            nodes: Array<{
              filename: string;
              body?: { content?: string };
            }>;
          };
        };
      };
      errors?: unknown[];
    };

    if (payload.errors?.length) {
      throw new Error(`Shopify GraphQL error reading theme files: ${JSON.stringify(payload.errors)}`);
    }

    const connection = payload.data?.theme?.files;
    if (!connection) break;

    for (const node of connection.nodes) {
      if (typeof node.body?.content === "string") {
        files.push({
          path: node.filename,
          content: node.body.content,
        });
      }
    }

    hasNextPage = connection.pageInfo.hasNextPage;
    after = connection.pageInfo.endCursor;
  }

  return files;
}

function normalizeThemeRole(role: string): "main" | "unpublished" | "demo" {
  const lower = role.toLowerCase();
  if (lower === "main") return "main";
  if (lower === "demo") return "demo";
  return "unpublished";
}
