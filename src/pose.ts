import { createContext } from 'react'
import type { Fold } from './contact'

// A temporary, externally directed fold uses the same mesh and hit testing
// as a pointer gesture. It never becomes part of the saved note model.
export const FoldPose = createContext<Fold | null>(null)
