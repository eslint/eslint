/**
 * @fileoverview The robots.txt file. The site is only reached through
 * eslint.org, so it shouldn't be crawled at its own address.
 */

import type { APIRoute } from "astro";

export const GET: APIRoute = () => new Response("User-agent: *\nDisallow: /\n");
