import { useEffect, useRef } from 'react'

/**
 * Hook for Intersection Observer-based scroll reveal animations.
 * Elements with class 'reveal' will get 'visible' added when in viewport.
 */
export function useScrollReveal(rootMargin = '-60px') {
  const observerRef = useRef(null)

  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible')
            observerRef.current?.unobserve(entry.target)
          }
        })
      },
      {
        rootMargin,
        threshold: 0.1,
      }
    )

    // Observe all elements with 'reveal' class
    const elements = document.querySelectorAll('.reveal')
    elements.forEach((el) => observerRef.current?.observe(el))

    return () => {
      observerRef.current?.disconnect()
    }
  }, [rootMargin])

  return observerRef
}
