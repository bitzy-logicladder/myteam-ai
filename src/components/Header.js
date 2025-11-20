'use client'
import { useRouter } from 'next/navigation'

export default function Header() {
  const router = useRouter()
  
  return (
    <header className="bg-white shadow-sm border-b">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <div 
          className="text-xl font-bold text-blue-600 cursor-pointer"
          onClick={() => router.push('/')}
        >
          myteam.ai
        </div>
        <nav className="space-x-4">
          <button 
            onClick={() => router.push('/dashboard')}
            className="text-gray-600 hover:text-gray-900"
          >
            Dashboard
          </button>
          <button 
            onClick={() => router.push('/hire')}
            className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
          >
            Hire Team
          </button>
        </nav>
      </div>
    </header>
  )
}