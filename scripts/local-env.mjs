import {randomBytes} from "node:crypto"
import {writeFileSync} from "node:fs"
const keys = ["ARCADE_ACCESS","IMMICH_DB_PASSWORD","TWENTY_DB_PASSWORD","ENCRYPTION_KEY","OMNIVOICE_API_KEY"]
const data = keys.map(key => key + "=" + randomBytes(32).toString("hex")).join("\n")
writeFileSync(".env.local", data + "\n", {flag: "wx",mode: 0o600})
