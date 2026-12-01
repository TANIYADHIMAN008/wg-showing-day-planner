export const CITIES = [
  { slug: "brampton", name: "Brampton", lat: 43.6834, lon: -79.7663 },
  { slug: "mississauga", name: "Mississauga", lat: 43.589, lon: -79.6441 },
  { slug: "toronto", name: "Toronto", lat: 43.6532, lon: -79.3832 },
  { slug: "vaughan", name: "Vaughan", lat: 43.8372, lon: -79.5083 },
  { slug: "oakville", name: "Oakville", lat: 43.4675, lon: -79.6877 },
  { slug: "milton", name: "Milton", lat: 43.5183, lon: -79.8774 },
] as const;
export type CitySlug = (typeof CITIES)[number]["slug"];
export const findCity = (slug: string) => CITIES.find((c) => c.slug === slug);
