import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { clearProject, readProjects, writeProject } from "./sheets.server";

const schema = z.object({
  row: z.number().int().min(2).max(5000),
  name: z.string().trim().min(1).max(120),
  category: z.string().max(60),
  target: z.number().finite().min(0),
  saved: z.number().finite().min(0),
  deadline: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
  status: z.string().max(40),
  priority: z.string().max(20),
  notes: z.string().max(500),
});

export const listProjects = createServerFn({ method: "GET" }).handler(async () => {
  try { return { ...(await readProjects()), error: null as string | null }; }
  catch (e) { console.error(e); return { projects: [], freeRows: [], error: "Não foi possível ler a aba de projetos" }; }
});

export const saveProject = createServerFn({ method: "POST" })
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data }) => { await writeProject(data); return { ok: true }; });

export const deleteProject = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ row: z.number().int().min(2).max(5000) }).parse(d))
  .handler(async ({ data }) => { await clearProject(data.row); return { ok: true }; });
