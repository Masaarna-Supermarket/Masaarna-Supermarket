// Products that have their own pre-built page (/p/<slug>/). Products added later in the admin
// open through /item/?id=… until the next build/deploy creates their page.
import { demoProducts } from "./demo";
export const BUILT = new Set(demoProducts.filter((p) => p.active).map((p) => p.id)); // only shown products get a pre-built page
