import React from 'react'

function Footer() {
  return (
    <footer className="text-center bg-red-600 text-white py-4 mt-8 text-sm">
      &copy; {new Date().getFullYear()} St Ives Specialist Hospital. All rights reserved.
    </footer>
  )
}

export default Footer