import type { DistributionCommand, DistroId } from "./catalog.ts"

type SearchRequest = {
  id: number
  catalogUrl: string
  query: string
  visible: DistroId[]
}

type SearchResponse =
  | { id: number; commands: DistributionCommand[] }
  | { id: number; error: string }

let nextRequestId = 0
const pending = new Map<
  number,
  {
    resolve: (commands: DistributionCommand[]) => void
    reject: (error: Error) => void
  }
>()
const worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
  type: "module",
})

worker.addEventListener("message", ({ data }: MessageEvent<SearchResponse>) => {
  const request = pending.get(data.id)
  if (!request) return
  pending.delete(data.id)
  if ("error" in data) request.reject(new Error(data.error))
  else request.resolve(data.commands)
})

export const searchCommands = ({
  query,
  visible,
}: Omit<SearchRequest, "id" | "catalogUrl">): Promise<
  DistributionCommand[]
> => {
  const id = nextRequestId
  nextRequestId += 1
  worker.postMessage(
    {
      id,
      catalogUrl: new URL("./catalog.json", window.location.href).href,
      query,
      visible,
    } satisfies SearchRequest,
  )
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }))
}
