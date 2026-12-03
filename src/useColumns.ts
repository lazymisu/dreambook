import { useEffect, useState } from 'react'

const count = () => (innerWidth < 640 ? 2 : innerWidth < 1024 ? 3 : 4)

export function useColumns() {
  const [n, setN] = useState(count)
  useEffect(() => {
    const onResize = () => setN(count())
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])
  return n
}
