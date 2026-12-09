export interface ApiBundleScan {
  listed: boolean
  apiBundles: number
  problems: { path: string, message: string }[]
}
