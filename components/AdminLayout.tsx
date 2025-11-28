import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '../supabaseClient'
import { PlusCircle, RefreshCcw, Users, Package, Tag, Database, DollarSign } from 'lucide-react'

type Tab = 'products' | 'categories' | 'users' | 'sales' | 'cash'

interface Category {
  id: number
  name: string
}

interface Product {
  id: number
  sku: string
  name: string
  price: number
  stock: number
  category_id: number | null
  image_url: string | null
}

interface Profile {
  id: string
  email: string | null
  role: 'admin' | 'cajero'
  created_at: string | null
}

interface Sale {
  id: string
  user_id: string
  total: number
  payment_method: string
  created_at: string
  profiles?: { email: string | null }
  sales_detail?: Array<{
    id: number
    product_id: number
    quantity: number
    unit_price: number
  }>
}

interface CashMovement {
  id: number
  user_id: string | null
  type: string | null
  amount: number
  note: string | null
  created_at: string
  profiles?: { email: string | null }
}

const serviceRoleKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY as string | undefined
const serviceUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAdmin = serviceRoleKey
  ? createClient(serviceUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null

// Generar SKU automático basado en categoría
const generateSkuFromCategory = (categoryId: number | null, products: Product[], categories: Category[]): string => {
  if (!categoryId) {
    return 'GEN-001' // Sin categoría
  }
  
  // Obtener nombre de categoría
  const category = categories.find(c => c.id === categoryId)
  if (!category) {
    return 'GEN-001'
  }
  
  // Obtener las 3 primeras letras de la categoría
  const categoryPrefix = category.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3)
    .padEnd(3, 'X') // Si tiene menos de 3 letras, rellenar con X
  
  // Buscar el último SKU de esta categoría
  const categoryProducts = products.filter(p => p.category_id === categoryId)
  const skuPattern = new RegExp(`^${categoryPrefix}-(\\d+)$`)
  
  let maxNumber = 0
  categoryProducts.forEach(p => {
    const match = p.sku.match(skuPattern)
    if (match) {
      const num = parseInt(match[1], 10)
      if (num > maxNumber) maxNumber = num
    }
  })
  
  // Generar nuevo número consecutivo
  const nextNumber = (maxNumber + 1).toString().padStart(3, '0')
  return `${categoryPrefix}-${nextNumber}`
}

const AdminLayout: React.FC = () => {
  const [tab, setTab] = useState<Tab>('products')
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [users, setUsers] = useState<Profile[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [cashMovements, setCashMovements] = useState<CashMovement[]>([])
  const [salesFilter, setSalesFilter] = useState<'all' | string>('all')
  const [newProduct, setNewProduct] = useState({ name: '', price: '', categoryId: '', sku: '', stock: '', imageUrl: '' })
  const [newCategory, setNewCategory] = useState('')
  const [newUser, setNewUser] = useState({ email: '', password: '', role: 'cajero' as 'admin' | 'cajero' })
  const [loading, setLoading] = useState(false)

  const loadCategories = useCallback(async () => {
    const { data, error } = await supabase.from('categories').select('*').order('name', { ascending: true })
    if (error) throw error
    setCategories(data ?? [])
  }, [])

  const loadProducts = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('*').order('name', { ascending: true })
    if (error) throw error
    setProducts(
      (data ?? []).map((item) => ({
        id: item.id,
        sku: item.sku,
        name: item.name,
        price: Number(item.price) || 0,
        stock: Number(item.stock) || 0,
        category_id: item.category_id,
        image_url: item.image_url,
      }))
    )
  }, [])

  const loadUsers = useCallback(async () => {
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (error) throw error
    setUsers(data as Profile[])
  }, [])

  const loadSales = useCallback(
    async (specificFilter?: string | 'all') => {
      const targetFilter = specificFilter ?? salesFilter
      let query = supabase
        .from('sales_header')
        .select(`*, profiles:profiles(email), sales_detail:sales_detail(*)`)
        .order('created_at', { ascending: false })
      if (targetFilter !== 'all') {
        query = query.eq('user_id', targetFilter)
      }
      const { data, error } = await query
      if (error) throw error
      setSales(data ?? [])
    },
    [salesFilter]
  )

  const loadCashMovements = useCallback(async () => {
    const { data, error } = await supabase
      .from('cash_movements')
      .select(`*, profiles:profiles(email)`)
      .order('created_at', { ascending: false })
    if (error) throw error
    setCashMovements(data ?? [])
  }, [])

  const formatSaleId = useCallback((id: string) => {
    if (!id) return '—'
    const chunk = id.split('-')[0] || id.slice(0, 8)
    return `#${chunk}`
  }, [])

  useEffect(() => {
    loadCategories().catch(console.error)
    loadProducts().catch(console.error)
    loadUsers().catch(console.error)
    loadSales().catch(console.error)
    loadCashMovements().catch(console.error)
  }, [loadCategories, loadProducts, loadUsers, loadSales, loadCashMovements])

  useEffect(() => {
    if (tab === 'sales') {
      loadSales().catch(console.error)
    }
  }, [tab, salesFilter, loadSales])

  useEffect(() => {
    if (tab === 'cash') {
      loadCashMovements().catch(console.error)
    }
  }, [tab, loadCashMovements])

  const categoryOptions = useMemo(
    () =>
      categories.map((cat) => (
        <option key={cat.id} value={cat.id}>
          {cat.name}
        </option>
      )),
    [categories]
  )

  const handleCreateProduct = async () => {
    if (!newProduct.name || !newProduct.price) {
      alert('Nombre y precio son obligatorios')
      return
    }
    try {
      setLoading(true)
      // Generar SKU automático basado en categoría
      const categoryId = newProduct.categoryId ? Number(newProduct.categoryId) : null
      const skuValue = newProduct.sku.trim() || generateSkuFromCategory(categoryId, products, categories)
      const stockValue = newProduct.stock ? Number(newProduct.stock) : 0
      const { error } = await supabase.from('products').insert({
        name: newProduct.name.trim(),
        price: Number(newProduct.price),
        category_id: categoryId,
        sku: skuValue,
        stock: stockValue,
        image_url: newProduct.imageUrl.trim() || null,
      })
      if (error) throw error
      setNewProduct({ name: '', price: '', categoryId: '', sku: '', stock: '', imageUrl: '' })
      await loadProducts()
    } catch (err: any) {
      alert('No se pudo crear el producto: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateProduct = async (id: number, payload: Partial<Product>) => {
    try {
      const { error } = await supabase.from('products').update(payload).eq('id', id)
      if (error) throw error
      await loadProducts()
    } catch (err: any) {
      alert('No se pudo actualizar el producto: ' + err.message)
    }
  }

  const handleDeleteProduct = async (id: number) => {
    if (!confirm('¿Eliminar este producto?')) return
    try {
      const { error } = await supabase.from('products').delete().eq('id', id)
      if (error) throw error
      await loadProducts()
    } catch (err: any) {
      alert('No se pudo eliminar el producto: ' + err.message)
    }
  }

  const handleCreateCategory = async () => {
    if (!newCategory.trim()) {
      alert('Ingresa un nombre de categoría')
      return
    }
    try {
      const { error } = await supabase.from('categories').insert({ name: newCategory.trim() })
      if (error) throw error
      setNewCategory('')
      await loadCategories()
    } catch (err: any) {
      alert('No se pudo crear la categoría: ' + err.message)
    }
  }

  const handleUpdateCategory = async (id: number, name: string) => {
    try {
      const { error } = await supabase.from('categories').update({ name }).eq('id', id)
      if (error) throw error
      await loadCategories()
      await loadProducts()
    } catch (err: any) {
      alert('No se pudo actualizar la categoría: ' + err.message)
    }
  }

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('¿Eliminar esta categoría? Los productos asociados quedarán sin categoría.')) return
    try {
      const { error } = await supabase.from('categories').delete().eq('id', id)
      if (error) throw error
      await loadCategories()
      await loadProducts()
    } catch (err: any) {
      alert('No se pudo eliminar la categoría: ' + err.message)
    }
  }

  const handleChangeUserRole = async (id: string, role: 'admin' | 'cajero') => {
    try {
      const { error } = await supabase.from('profiles').update({ role }).eq('id', id)
      if (error) throw error
      await loadUsers()
    } catch (err: any) {
      alert('No se pudo actualizar el rol: ' + err.message)
    }
  }

  const handleCreateUser = async () => {
    if (!newUser.email || !newUser.password) {
      alert('Email y contraseña son obligatorios')
      return
    }
    try {
      setLoading(true)
      // Intentar crear usuario con supabaseAdmin si está disponible
      if (supabaseAdmin) {
        const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: newUser.email.trim(),
          password: newUser.password,
          email_confirm: true,
          user_metadata: { role: newUser.role },
        })
        if (authError) throw authError
        // El trigger handle_new_user debería crear el perfil automáticamente
        // Pero por si acaso, esperamos un poco y recargamos
        await new Promise(resolve => setTimeout(resolve, 500))
      } else {
        // Si no hay SERVICE_ROLE_KEY, usar signUp normal (requiere confirmación de email)
        const { data: authUser, error: authError } = await supabase.auth.signUp({
          email: newUser.email.trim(),
          password: newUser.password,
          options: {
            data: { role: newUser.role }
          }
        })
        if (authError) throw authError
        // Actualizar el perfil con el rol
        if (authUser.user) {
          const { error: profileError } = await supabase
            .from('profiles')
            .update({ role: newUser.role })
            .eq('id', authUser.user.id)
          if (profileError) throw profileError
        }
      }
      setNewUser({ email: '', password: '', role: 'cajero' })
      await loadUsers()
      alert('Usuario creado exitosamente')
    } catch (err: any) {
      alert('No se pudo crear el usuario: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const renderTab = () => {
    switch (tab) {
      case 'products':
        return (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
              <div className="flex flex-col flex-1">
                <label className="text-xs font-semibold text-gray-600 mb-1">Nombre</label>
                <input
                  value={newProduct.name}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, name: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2"
                  placeholder="Ej. Plátano Isla"
                />
              </div>
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-gray-600 mb-1">SKU (auto)</label>
                <input
                  value={newProduct.sku}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, sku: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2 bg-gray-50"
                  placeholder="Se genera automáticamente"
                  readOnly
                />
              </div>
              <div className="flex flex-col flex-1">
                <label className="text-xs font-semibold text-gray-600 mb-1">URL de Imagen</label>
                <input
                  value={newProduct.imageUrl}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2"
                  placeholder="https://ejemplo.com/imagen.jpg"
                />
              </div>
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-gray-600 mb-1">Precio</label>
                <input
                  type="number"
                  step="0.01"
                  value={newProduct.price}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, price: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2"
                  placeholder="0.00"
                />
              </div>
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-gray-600 mb-1">Stock inicial (kg)</label>
                <input
                  type="number"
                  step="0.001"
                  value={newProduct.stock}
                  onChange={(e) => setNewProduct((prev) => ({ ...prev, stock: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2"
                  placeholder="0.000"
                />
              </div>
              <div className="flex flex-col">
                <label className="text-xs font-semibold text-gray-600 mb-1">Categoría</label>
                <select
                  value={newProduct.categoryId}
                  onChange={(e) => {
                    const categoryId = e.target.value
                    setNewProduct((prev) => ({ ...prev, categoryId }))
                    // Generar SKU automático cuando se selecciona categoría
                    if (categoryId) {
                      const autoSku = generateSkuFromCategory(Number(categoryId), products, categories)
                      setNewProduct((prev) => ({ ...prev, sku: autoSku }))
                    } else {
                      setNewProduct((prev) => ({ ...prev, sku: '' }))
                    }
                  }}
                  className="border border-gray-300 rounded px-3 py-2"
                >
                  <option value="">Sin categoría</option>
                  {categoryOptions}
                </select>
              </div>
              <button
                onClick={handleCreateProduct}
                className="bg-[#704559] text-white px-4 py-2 rounded font-semibold h-10 flex items-center justify-center gap-2"
                disabled={loading}
              >
                <PlusCircle size={16} />
                {loading ? 'Guardando...' : 'Agregar producto'}
              </button>
            </div>

            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="p-3 text-xs font-semibold text-gray-500">ID</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">SKU</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Producto</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Precio</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Stock (kg)</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Categoría</th>
                    <th className="p-3 text-xs font-semibold text-gray-500 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="p-3 text-sm text-gray-500">#{product.id}</td>
                      <td className="p-3 text-sm">
                        <input
                          defaultValue={product.sku}
                          className="border border-gray-200 rounded px-2 py-1 w-32"
                          onBlur={(e) => {
                            const value = e.target.value.trim().toUpperCase()
                            if (!value || value === product.sku) {
                              e.target.value = product.sku
                              return
                            }
                            handleUpdateProduct(product.id, { sku: value })
                          }}
                        />
                      </td>
                      <td className="p-3 text-sm">
                        <input
                          defaultValue={product.name}
                          className="border border-gray-200 rounded px-2 py-1 w-full"
                          onBlur={(e) => {
                            const value = e.target.value.trim()
                            if (!value || value === product.name) {
                              e.target.value = product.name
                              return
                            }
                            handleUpdateProduct(product.id, { name: value })
                          }}
                        />
                      </td>
                      <td className="p-3 text-sm">
                        <input
                          type="number"
                          step="0.01"
                          defaultValue={product.price.toFixed(2)}
                          className="border border-gray-200 rounded px-2 py-1 w-28"
                          onBlur={(e) => {
                            const value = Number(e.target.value)
                            if (!value || value === product.price) {
                              e.target.value = product.price.toFixed(2)
                              return
                            }
                            handleUpdateProduct(product.id, { price: value })
                          }}
                        />
                      </td>
                      <td className="p-3 text-sm">
                        <input
                          type="number"
                          step="0.001"
                          defaultValue={product.stock.toFixed(3)}
                          className="border border-gray-200 rounded px-2 py-1 w-28"
                          onBlur={(e) => {
                            const value = Number(e.target.value)
                            if (!Number.isFinite(value) || value === product.stock) {
                              e.target.value = product.stock.toFixed(3)
                              return
                            }
                            handleUpdateProduct(product.id, { stock: value })
                          }}
                        />
                      </td>
                      <td className="p-3 text-sm">
                        <select
                          defaultValue={product.category_id ?? ''}
                          className="border border-gray-200 rounded px-2 py-1"
                          onChange={(e) => {
                            const value = e.target.value ? Number(e.target.value) : null
                            handleUpdateProduct(product.id, { category_id: value })
                          }}
                        >
                          <option value="">Sin categoría</option>
                          {categoryOptions}
                        </select>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteProduct(product.id)}
                          className="text-sm text-red-600 hover:text-red-800"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      case 'categories':
        return (
          <div className="space-y-6">
            <div className="flex gap-3">
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="border border-gray-300 rounded px-3 py-2 flex-1"
                placeholder="Nueva categoría"
              />
              <button
                onClick={handleCreateCategory}
                className="bg-[#704559] text-white px-4 py-2 rounded font-semibold"
              >
                Agregar
              </button>
            </div>
            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="p-3 text-xs font-semibold text-gray-500">ID</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Nombre</th>
                    <th className="p-3 text-xs font-semibold text-gray-500 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {categories.map((category) => (
                    <tr key={category.id} className="hover:bg-gray-50">
                      <td className="p-3 text-sm text-gray-500">#{category.id}</td>
                      <td className="p-3 text-sm">
                        <input
                          defaultValue={category.name}
                          className="border border-gray-200 rounded px-2 py-1 w-full"
                          onBlur={(e) => {
                            const value = e.target.value.trim()
                            if (!value || value === category.name) {
                              e.target.value = category.name
                              return
                            }
                            handleUpdateCategory(category.id, value)
                          }}
                        />
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteCategory(category.id)}
                          className="text-sm text-red-600 hover:text-red-800"
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      case 'users':
        return (
          <div className="space-y-6">
            <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm p-3 rounded">
              Para crear un usuario nuevo directamente desde el panel necesitas definir la variable
              <code className="px-1 bg-yellow-100 rounded mx-1">VITE_SUPABASE_SERVICE_ROLE_KEY</code> (solo en desarrollo).
              En producción se recomienda usar la pantalla de registro estándar.
            </div>
            <div className="flex flex-col gap-3 md:flex-row md:items-end">
              <div className="flex-1">
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Email</label>
                <input
                  type="email"
                  value={newUser.email}
                  onChange={(e) => setNewUser((prev) => ({ ...prev, email: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2 w-full"
                  placeholder="usuario@pos.com"
                />
              </div>
              <div className="flex-1">
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Contraseña</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={(e) => setNewUser((prev) => ({ ...prev, password: e.target.value }))}
                  className="border border-gray-300 rounded px-3 py-2 w-full"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-600 mb-1 block">Rol</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser((prev) => ({ ...prev, role: e.target.value as 'admin' | 'cajero' }))}
                  className="border border-gray-300 rounded px-3 py-2"
                >
                  <option value="cajero">Cajero</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <button
                onClick={handleCreateUser}
                className="bg-[#704559] text-white px-4 py-2 rounded font-semibold h-10"
                disabled={loading}
              >
                Crear usuario
              </button>
            </div>

            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="p-3 text-xs font-semibold text-gray-500">Email</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Rol</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Creado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-gray-50">
                      <td className="p-3 text-sm text-gray-800">{user.email ?? '—'}</td>
                      <td className="p-3 text-sm">
                        <select
                          value={user.role ?? 'cajero'}
                          onChange={(e) => handleChangeUserRole(user.id, e.target.value as 'admin' | 'cajero')}
                          className="border border-gray-200 rounded px-2 py-1"
                        >
                          <option value="cajero">Cajero</option>
                          <option value="admin">Admin</option>
                        </select>
                      </td>
                      <td className="p-3 text-sm text-gray-500">
                        {user.created_at ? new Date(user.created_at).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      case 'sales':
        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={salesFilter}
                onChange={(e) => setSalesFilter(e.target.value as 'all' | string)}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option value="all">Todos los cajeros</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.email ?? user.id.slice(0, 8)}
                  </option>
                ))}
              </select>
              <button
                onClick={() => loadSales().catch(console.error)}
                className="px-3 py-2 text-sm border border-gray-300 rounded flex items-center gap-2"
              >
                <RefreshCcw size={14} />
                Actualizar
              </button>
            </div>
            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="p-3 text-xs font-semibold text-gray-500">ID</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Cajero</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Fecha</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Método</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Total</th>
                    <th className="p-3 text-xs font-semibold text-gray-500">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sales.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-gray-500">
                        Sin ventas registradas
                      </td>
                    </tr>
                  ) : (
                    sales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-gray-50">
                        <td className="p-3 text-sm text-gray-600">{formatSaleId(sale.id)}</td>
                        <td className="p-3 text-sm text-gray-800">{sale.profiles?.email ?? '—'}</td>
                        <td className="p-3 text-sm text-gray-600">{new Date(sale.created_at).toLocaleString()}</td>
                        <td className="p-3 text-sm text-gray-600 capitalize">{sale.payment_method}</td>
                        <td className="p-3 text-sm text-gray-900 font-semibold">S/. {Number(sale.total).toFixed(2)}</td>
                        <td className="p-3 text-xs text-gray-600">
                          {sale.sales_detail && sale.sales_detail.length ? (
                            <div className="space-y-1">
                              {sale.sales_detail.slice(0, 3).map((detail) => (
                                <div key={detail.id} className="flex justify-between">
                                  <span># {detail.product_id}</span>
                                  <span>
                                    {Number(detail.quantity).toFixed(2)} x S/. {Number(detail.unit_price).toFixed(2)}
                                  </span>
                                </div>
                              ))}
                              
                              {sale.sales_detail.length > 3 && (
                                <div className="text-gray-400">+{sale.sales_detail.length - 3} más</div>
                              )}
                            </div>
                          ) : (
                            <span>Sin detalle</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )
      case 'cash':
        return (
          <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
            <table className="w-full text-left">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-3 text-xs font-semibold text-gray-500">Tipo</th>
                  <th className="p-3 text-xs font-semibold text-gray-500">Cajero</th>
                  <th className="p-3 text-xs font-semibold text-gray-500">Monto</th>
                  <th className="p-3 text-xs font-semibold text-gray-500">Nota</th>
                  <th className="p-3 text-xs font-semibold text-gray-500">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cashMovements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-gray-500">
                      No hay movimientos de caja
                    </td>
                  </tr>
                ) : (
                  cashMovements.map((movement) => (
                    <tr key={movement.id} className="hover:bg-gray-50">
                      <td className="p-3 text-sm text-gray-700 capitalize">{movement.type}</td>
                      <td className="p-3 text-sm text-gray-600">{movement.profiles?.email ?? '—'}</td>
                      <td className="p-3 text-sm text-gray-900 font-semibold">S/. {Number(movement.amount).toFixed(2)}</td>
                      <td className="p-3 text-sm text-gray-500">{movement.note || '—'}</td>
                      <td className="p-3 text-sm text-gray-600">{new Date(movement.created_at).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )
      default:
        return null
    }
  }

  const tabs: Array<{ id: Tab; label: string; icon: React.ReactNode }> = [
    { id: 'products', label: 'Productos', icon: <Package size={16} /> },
    { id: 'categories', label: 'Categorías', icon: <Tag size={16} /> },
    { id: 'users', label: 'Usuarios', icon: <Users size={16} /> },
    { id: 'sales', label: 'Ventas', icon: <Database size={16} /> },
    { id: 'cash', label: 'Caja', icon: <DollarSign size={16} /> },
  ]

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Panel de administración</h1>
          <p className="text-sm text-gray-500">Control del POS Verdulería</p>
        </div>
        <button
          onClick={() => supabase.auth.signOut()}
          className="px-4 py-2 border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50"
        >
          Cerrar sesión
        </button>
      </header>
      <div className="px-6 py-4">
        <div className="bg-white rounded-lg shadow border border-gray-200">
          <div className="flex flex-wrap border-b border-gray-200">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold ${
                  tab === item.id ? 'text-[#704559] border-b-2 border-[#704559]' : 'text-gray-500'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            ))}
          </div>
          <div className="p-6 bg-gray-50">{renderTab()}</div>
        </div>
      </div>
    </div>
  )
}

export default AdminLayout

