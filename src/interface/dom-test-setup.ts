import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// Testing Library unmounts by itself only where `afterEach` is a global, and Vitest's globals are off.
afterEach(cleanup)
