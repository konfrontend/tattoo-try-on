import type { Ink } from '../try-on'

/** A User set Design as kept on the device. */
export interface StoredDesign {
  id: string
  name: string
  /** The re-encoded image. */
  image: Blob
  ink: Ink
  /** The User set lists Designs by it, lowest first. */
  order: number
}

export interface DesignStore {
  list(): Promise<StoredDesign[]>
  put(design: StoredDesign): Promise<void>
  delete(id: string): Promise<void>
}

const DATABASE = 'tattoo-try-on'
const USER_SET = 'user-set'

function done<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** The User set in the browser's IndexedDB; opened on first use, so a browser without it fails each call instead of the page. */
export function createIndexedDbStore(): DesignStore {
  let database: Promise<IDBDatabase> | undefined

  function open() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(USER_SET, { keyPath: 'id' })
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    return database
  }

  async function run<T>(mode: IDBTransactionMode, action: (designs: IDBObjectStore) => IDBRequest<T>) {
    const transaction = (await open()).transaction(USER_SET, mode)
    // A write is kept only once its transaction completes; a request can succeed and its transaction still abort, over quota.
    const complete = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
    const [result] = await Promise.all([done(action(transaction.objectStore(USER_SET))), complete])
    return result
  }

  return {
    list: () => run('readonly', (designs) => designs.getAll() as IDBRequest<StoredDesign[]>),
    put: async (design) => void (await run('readwrite', (designs) => designs.put(design))),
    delete: (id) => run('readwrite', (designs) => designs.delete(id)),
  }
}
