const nodeCrypto = {
  randomBytes(length: number) {
    const bytes = new Uint8Array(length)
    globalThis.crypto.getRandomValues(bytes)
    return bytes
  }
}

export default nodeCrypto
