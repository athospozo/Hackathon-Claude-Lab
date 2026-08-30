declare module "shapefile" {
  export interface Feature {
    type: "Feature";
    properties: Record<string, unknown>;
    geometry: unknown;
  }

  export interface Source {
    read(): Promise<{ done: true; value?: undefined } | { done: false; value: Feature }>;
  }

  export function open(shp: string, dbf?: string): Promise<Source>;
}
