import { Rpc } from "@opencode/plugin/rpc"

export const Quotas = Rpc.define({
  id: "quotas",
  methods: {
    list: {
      input: { type: "object", properties: { force: { type: "boolean" } } },
      output: { type: "object", properties: { accounts: { type: "array" }, fetchedAt: { type: "number" } }, required: ["accounts", "fetchedAt"] },
    },
  },
  events: {},
})
