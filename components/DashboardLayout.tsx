
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import { 
  Search, 
  PlusCircle, 
  Barcode, 
  AlignJustify,
  Home,
  ShoppingCart,
  Delete,
  User,
  LogOut,
  Banknote,
  CreditCard,
  Smartphone,
  ArrowLeft,
  CheckCircle,
  X,
  Printer,
  Send,
  Check,
  Settings,
  Upload,
  Image as ImageIcon
} from 'lucide-react';

interface DashboardLayoutProps {
  isBlurred?: boolean;
  userRole?: 'admin' | 'cajero';
  cashReloadSignal?: number;
}

const CATEGORY_COLORS: Record<string, string> = {
  frutas: 'bg-[#FADCD9] text-[#8B4513]',
  verduras: 'bg-[#C1E1C1] text-[#2E8B57]',
  tuberculos: 'bg-[#E6CCB2] text-[#5D4037]',
  frutales: 'bg-[#FFE5B4] text-[#D2691E]',
  hortalizas: 'bg-[#98FB98] text-[#006400]',
  bulbos: 'bg-[#E0B0FF] text-[#4B0082]',
  legumbres: 'bg-[#FFFACD] text-[#8B8000]',
  citricos: 'bg-[#FFD700] text-[#8B4500]',
  tropicales: 'bg-[#FF7F50] text-[#8B0000]',
  hierbas: 'bg-[#ACE1AF] text-[#006400]',
};

const buildSku = (name: string) => {
  const cleaned = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  const suffix = Date.now().toString().slice(-4);
  return `${cleaned || 'SKU'}-${suffix}`;
};
const FALLBACK_IMG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><rect width='100%25' height='100%25' fill='%23e5e7eb'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-size='20' fill='%236b7280'>Sin Imagen</text></svg>";

interface Category {
  id: number;
  name: string;
}

interface Product {
  id: number;
  sku: string;
  name: string;
  price: number;
  stock: number;
  category_id: number | null;
  image_url: string | null;
  unit?: string;
}

interface CartItem {
  product: Product;
  qty: number;
}

interface DashboardSummary {
  total_vendido: number;
  totales_pago: Record<string, number>;
  movimientos: Array<{
    id: number;
    type: string;
    direction: string;
    amount: number;
    note: string | null;
    created_at: string;
    cash_session_id: string | null;
  }>;
}

type ViewState = 'pos' | 'payment' | 'receipt' | 'backend' | 'sales' | 'cash';

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  isBlurred = false,
  userRole = 'cajero',
  cashReloadSignal = 0,
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [view, setView] = useState<ViewState>('pos');
  const [paymentMethod, setPaymentMethod] = useState('efectivo');
  const [tenderAmount, setTenderAmount] = useState('');
  const [sales, setSales] = useState<any[]>([]);
  const [salesLoading, setSalesLoading] = useState(false);
  const [cashMovements, setCashMovements] = useState<any[]>([]);
  const [cashLoading, setCashLoading] = useState(false);
  const [cashSummary, setCashSummary] = useState<DashboardSummary | null>(null);
  const [uploadingProductId, setUploadingProductId] = useState<number | null>(null);
  const [recordingSale, setRecordingSale] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const isAdmin = userRole === 'admin';

  const filteredProducts = useMemo(() => {
    let filtered = products;
    
    // Filtrar por categoría
    if (activeCategory !== 'all') {
      filtered = filtered.filter((p) => String(p.category_id ?? '') === activeCategory);
    }
    
    // Filtrar por búsqueda
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter((p) => 
        p.name.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }, [activeCategory, products, searchQuery]);

  const categoryMap = useMemo(() => {
    const map = new Map<number, string>();
    categories.forEach((cat) => map.set(cat.id, cat.name));
    return map;
  }, [categories]);

  const categoryButtons = useMemo(() => {
    const dynamic = categories.map((cat) => {
      const colorClass = CATEGORY_COLORS[cat.name?.toLowerCase()] ?? 'bg-white text-gray-700';
      return { id: String(cat.id), name: cat.name, color: colorClass };
    });

    return [
      { id: 'all', name: 'Todo', color: 'bg-gray-200 text-gray-700', icon: <Home size={16} /> },
      ...dynamic,
    ];
  }, [categories]);

  const paymentTotals = useMemo(() => {
    if (!cashSummary?.totales_pago) return [];
    return Object.entries(cashSummary.totales_pago).map(([method, total]) => ({
      method,
      total: Number(total) || 0,
    }));
  }, [cashSummary]);

  const loadCategories = useCallback(async () => {
    const { data, error } = await supabase.from('categories').select('*').order('name', { ascending: true });
    if (error) throw error;
    setCategories(data ?? []);
  }, []);

  const loadProducts = useCallback(async () => {
    const { data, error } = await supabase.from('products').select('*').order('name', { ascending: true });
    if (error) throw error;
    const normalized: Product[] = (data ?? []).map((item: any) => ({
      id: item.id,
      sku: item.sku,
      name: item.name,
      price: Number(item.price) || 0,
      stock: Number(item.stock) || 0,
      category_id: item.category_id,
      image_url: item.image_url,
      unit: 'kg',
    }));
    setProducts(normalized);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      setCatalogLoading(true);
      setCatalogError(null);
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err: any) {
      setCatalogError(err.message);
    } finally {
      setCatalogLoading(false);
    }
  }, [loadCategories, loadProducts]);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      const incrementAmount = 1.5;
      const currentQty = existing ? existing.qty : 0;
      const desiredQty = currentQty + incrementAmount;

      if (product.stock > 0 && desiredQty > product.stock) {
        alert('Stock insuficiente para este producto');
        return prev;
      }

      if (existing) {
        return prev.map(item => 
          item.product.id === product.id 
          ? { ...item, qty: desiredQty } 
          : item
        );
      }
      if (product.stock <= 0) {
        alert('Producto sin stock disponible');
        return prev;
      }
      return [...prev, { product, qty: incrementAmount }];
    });
  };

  const updateCartQty = (productId: number, qty: number) => {
    setCart(prev =>
      prev
        .map(item => item.product.id === productId ? { ...item, qty } : item)
        .filter(item => item.qty > 0)
    );
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.product.price * item.qty), 0);

  const handleTenderInput = (val: string) => {
    if (val === 'backspace') {
      setTenderAmount((prev) => prev.slice(0, -1));
    } else {
      setTenderAmount((prev) => prev + val);
    }
  };

  const handleQuickCash = (amount: number) => {
    const current = parseFloat(tenderAmount) || 0;
    setTenderAmount((current + amount).toString());
  };

  const resetOrder = () => {
    setCart([]);
    setTenderAmount('');
    setView('pos');
  };

  const uploadProductImage = useCallback(
    async (productId: number, file: File) => {
      const fileExt = file.name.split('.').pop();
      const path = `product-${productId}-${Date.now()}.${fileExt}`;
      setUploadingProductId(productId);

      try {
        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(path, file, { upsert: true });
        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('product-images').getPublicUrl(path);
        const publicUrl = data.publicUrl;

        const { error: updateError } = await supabase
          .from('products')
          .update({ image_url: publicUrl })
          .eq('id', productId);
        if (updateError) throw updateError;

        await loadProducts();
      } catch (err: any) {
        alert(`No se pudo subir la imagen: ${err.message}`);
      } finally {
        setUploadingProductId(null);
      }
    },
    [loadProducts]
  );

  const handleImageUpload = (productId: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      uploadProductImage(productId, file);
      event.target.value = '';
    }
  };

  // Calculate Change / Remaining
  const tenderedValue = parseFloat(tenderAmount) || 0;
  const difference = cartTotal - tenderedValue;
  const isChange = difference < 0;
  const changeAmount = Math.abs(difference);
  const loadSales = useCallback(async () => {
    try {
      setSalesLoading(true);
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return;

      const role = (user.app_metadata?.role as 'admin' | 'cajero') ?? 'cajero';

      let query = supabase
        .from('sales_header')
        .select(
          `
        *,
        profiles:profiles(email),
        sales_detail:sales_detail(*)
      `
        )
        .order('created_at', { ascending: false });

      if (role !== 'admin') {
        query = query.eq('user_id', user.id);
      }

      const { data: rows, error } = await query;
      if (error) throw error;
      setSales(rows || []);
    } catch (error) {
      console.error('Error cargando ventas:', error);
    } finally {
      setSalesLoading(false);
    }
  }, []);

  const loadCashMovements = useCallback(async () => {
    try {
      setCashLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setCashSummary(null);
        setCashMovements([]);
        return;
      }
      const { data, error } = await supabase.rpc('fn_obtener_dashboard_caja', {
        p_fecha: new Date().toISOString().split('T')[0],
        p_user_id: user.id,
      });
      if (error) throw error;
      const payload = Array.isArray(data) ? data[0] : data;

      if (!payload) {
        setCashSummary(null);
        setCashMovements([]);
        return;
      }

      const totalsObject: Record<string, number> = payload.totales_pago
        ? Object.entries(payload.totales_pago as Record<string, any>).reduce((acc, [method, total]) => {
            acc[method] = Number(total) || 0;
            return acc;
          }, {} as Record<string, number>)
        : {};

      const movementsArray = Array.isArray(payload.movimientos) ? payload.movimientos : [];

      setCashSummary({
        total_vendido: Number(payload.total_vendido ?? 0),
        totales_pago: totalsObject,
        movimientos: movementsArray,
      });
      setCashMovements(movementsArray);
    } catch (error) {
      console.error('Error cargando dashboard de caja:', error);
    } finally {
      setCashLoading(false);
    }
  }, []);

  const recordSale = useCallback(async () => {
    if (!cart.length) {
      alert('Agrega productos antes de registrar una venta');
      return;
    }

    try {
      setRecordingSale(true);
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) throw new Error('No hay usuario autenticado');

      const saleItems = cart.map((item) => ({
        product_id: item.product.id,
        quantity: Number(item.qty.toFixed(3)),
        unit_price: Number(item.product.price.toFixed(2)),
      }));

      const { error } = await supabase.rpc('fn_registrar_venta', {
        p_user_id: user.id,
        p_payment_method: paymentMethod,
        p_items: saleItems,
      });

      if (error) throw error;

      await loadSales();
      await refreshCatalog();
      await loadCashMovements();
      setView('receipt');
    } catch (err: any) {
      alert(`No se pudo registrar la venta: ${err.message}`);
    } finally {
      setRecordingSale(false);
    }
  }, [cart, paymentMethod, loadSales, refreshCatalog, loadCashMovements]);


  useEffect(() => {
    if (view === 'sales') {
      loadSales();
    }
  }, [view, loadSales]);

  useEffect(() => {
    if (view === 'cash') {
      loadCashMovements();
    }
  }, [view, loadCashMovements]);

  useEffect(() => {
    if (cashReloadSignal > 0) {
      loadCashMovements();
    }
  }, [cashReloadSignal, loadCashMovements]);
  return (
    <div className={`flex flex-col h-screen bg-gray-100 text-gray-800 transition-all duration-300 ${isBlurred ? 'blur-[2px]' : ''}`}>
      
      {/* Header */}
      <header className="h-14 bg-white border-b border-gray-300 flex shrink-0 shadow-sm z-20 relative">
        {/* Nueva orden */}
        <button onClick={resetOrder}>Nueva orden</button>

        {/* Header Left (Matches Cart Width 420px) */}
        <div className="w-[420px] border-r border-gray-300 flex items-center justify-between px-3 shrink-0">
          <div className="flex items-center space-x-2">
            <button 
              onClick={() => setView('pos')}
              className={`px-3 py-1 font-medium text-sm rounded-sm transition-colors ${view === 'pos' ? 'bg-gray-700 text-white' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
            >
              Registrar
            </button>
            <button 
              onClick={() => { setView('sales'); loadSales(); }}
              className={`px-3 py-1 font-medium text-sm rounded-sm transition-colors ${view === 'sales' ? 'bg-gray-700 text-white' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
            >
              Ventas
            </button>
            {isAdmin && (
              <button 
                onClick={() => { setView('cash'); loadCashMovements(); }}
                className={`px-3 py-1 font-medium text-sm rounded-sm transition-colors ${view === 'cash' ? 'bg-gray-700 text-white' : 'bg-gray-200 hover:bg-gray-300 text-gray-700'}`}
              >
                Caja
              </button>
            )}
            <button className="p-1 text-gray-500 hover:bg-gray-100 rounded-full">
              <PlusCircle size={18} />
            </button>
          </div>
          <div className="px-2 py-0.5 bg-gray-200 text-gray-700 text-xs font-bold rounded border border-gray-300">
            1001
          </div>
        </div>

        {/* Header Right (Main Workspace) */}
        <div className="flex-1 flex items-center px-3 gap-4">
            {/* Conditional header content based on view */}
            {view === 'pos' && (
                <>
                  {/* DIGITAL SCALE DISPLAY */}
                  <div className="flex h-12 border-4 border-gray-300 rounded overflow-hidden shadow-md">
                      {/* Digital Number Display */}
                      <div className="bg-[#39FF14] w-48 flex items-center justify-end px-2 shadow-inner relative overflow-hidden">
                          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)', backgroundSize: '4px 4px'}}></div>
                          <span className="font-digital text-black text-6xl leading-none tracking-widest translate-y-1">
                              1.500
                          </span>
                      </div>
                      {/* Unit Box */}
                      <div className="bg-[#2c3e50] w-14 flex items-center justify-center border-l border-gray-600">
                          <span className="text-white font-medium text-xl">kg</span>
                      </div>
                  </div>

                  <div className="flex-1 max-w-md ml-auto">
                    <div className="relative group">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#704559]" size={16} />
                      <input 
                        type="text" 
                        placeholder="Buscar productos..." 
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-1.5 bg-gray-50 border border-gray-200 focus:bg-white focus:border-[#704559] rounded-sm text-sm focus:outline-none transition-all shadow-inner"
                      />
                    </div>
                  </div>
                </>
            )}
            
            {view === 'payment' && (
                <div className="flex-1 flex justify-center">
                   <h1 className="text-xl font-bold text-gray-600">PAGOS</h1>
                </div>
            )}

            {view === 'receipt' && (
                <div className="flex-1 flex justify-center">
                   <h1 className="text-xl font-bold text-gray-600">RECIBO</h1>
                </div>
            )}

            {view === 'backend' && (
                <div className="flex-1 flex justify-center">
                   <h1 className="text-xl font-bold text-gray-600">GESTIÓN DE INVENTARIO (Temporal)</h1>
                </div>
            )}

            {view === 'sales' && (
                <div className="flex-1 flex justify-center">
                   <h1 className="text-xl font-bold text-gray-600">VENTAS</h1>
                </div>
            )}

            {view === 'cash' && (
                <div className="flex-1 flex justify-center">
                   <h1 className="text-xl font-bold text-gray-600">CAJA</h1>
                </div>
            )}

          <div className="flex items-center space-x-3 text-gray-500 ml-auto">
            <div className="flex items-center gap-1 pr-2 border-r border-gray-300">
               <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
               <span className="text-xs font-medium text-green-600">Conectado</span>
            </div>
            
            {isAdmin && (
              <button 
                onClick={() => setView(view === 'backend' ? 'pos' : 'backend')}
                className={`p-2 rounded transition-colors ${view === 'backend' ? 'bg-[#704559] text-white shadow-md' : 'hover:bg-gray-100 hover:text-gray-800'}`}
                title="Gestión de Productos"
              >
                <Settings size={20} />
              </button>
            )}

            <button 
              onClick={async () => { await supabase.auth.signOut(); }}
              className="px-3 py-1 rounded bg-gray-200 hover:bg-gray-300 text-gray-700 flex items-center gap-1"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

      </header>

      {/* CONTENT AREA */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* VIEW: POS (Standard) */}
        {view === 'pos' && (
            <>
                {/* LEFT PANEL: Cart / Numpad */}
                <div className="w-[420px] bg-white border-r border-gray-300 flex flex-col relative shadow-lg z-10 shrink-0">
                
                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto scrollbar-thin">
                    {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-gray-300 space-y-4">
                        <ShoppingCart size={80} strokeWidth={1} />
                        <p className="font-medium text-gray-400 text-lg">La cesta está vacía</p>
                        <p className="text-sm text-gray-400 max-w-[200px] text-center">Seleccione productos de la derecha para comenzar una venta</p>
                    </div>
                    ) : (
                    <div className="flex flex-col">
                        <div className="bg-gray-100 px-4 py-2 text-xs font-bold text-gray-500 border-b border-gray-200 flex sticky top-0 z-10">
                            <span className="flex-1">Producto</span>
                            <span className="w-20 text-center">Precio U.</span>
                            <span className="w-16 text-center">Cant/ Kg</span>
                            <span className="w-20 text-right">Total</span>
                        </div>
                        {cart.map((item, idx) => {
                          const unitLabel = item.product.unit ?? 'kg';
                          return (
                            <div key={idx} className={`px-4 py-3 border-b border-gray-100 hover:bg-blue-50 group flex items-center gap-2 ${idx === cart.length - 1 ? 'bg-blue-50/50' : ''}`}>
                                <div className="flex-1">
                                  <p className="text-base font-bold text-gray-800 leading-tight truncate">{item.product.name}</p>
                                </div>
                                <div className="w-20 text-center text-xs font-medium text-gray-500">
                                    S/. {item.product.price.toFixed(2)} <span className='text-[10px]'>/{unitLabel}</span>
                                </div>
                                <div className="w-20 text-center font-bold text-gray-700">
                                  <input
                                    type="number"
                                    step="0.001"
                                    value={item.qty.toFixed(3)}
                                    onChange={(e) => {
                                      const raw = e.target.value.replace(',', '.')
                                      const value = parseFloat(raw)
                                      updateCartQty(item.product.id, Number.isFinite(value) ? value : 0)
                                    }}
                                    className="w-20 border border-gray-300 rounded px-1 py-0.5 text-right text-sm"
                                  />
                                </div>
                                <div className="w-20 text-right font-bold text-gray-900">
                                S/. {(item.product.price * item.qty).toFixed(2)}
                                </div>
                                <button
                                  onClick={() => removeFromCart(item.product.id)}
                                  className="text-red-500 hover:text-red-700"
                                  title="Quitar"
                                >
                                  <Delete className="w-4 h-4" />
                                </button>
                            </div>
                          );
                        })}
                    </div>
                    )}
                </div>

                {/* Totals Section */}
                <div className="border-t border-gray-200 px-4 py-4 bg-gray-50 space-y-4">
                    <div className="flex justify-between items-end">
                      <span className="text-gray-800 text-xl font-bold">Total</span>
                      <span className="text-gray-900 text-3xl font-bold">S/. {cartTotal.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-gray-500">
                      Ajusta cantidades directamente en la tabla o elimina productos si te equivocaste. Cuando estés listo, pasa a la pantalla de pago.
                    </p>
                    <button 
                        onClick={() => setView('payment')}
                        disabled={cart.length === 0}
                        className="w-full h-[60px] bg-[#28a745] hover:bg-[#218838] disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-xl font-semibold flex items-center justify-center shadow-inner active:bg-[#1e7e34] transition-colors"
                    >
                        Pago
                    </button>
                </div>
                </div>

                {/* RIGHT PANEL: Product Catalog */}
                <div className="flex-1 flex flex-col bg-[#f0f0f0] overflow-hidden">
                    
                    {/* Category Breadcrumbs */}
                    <div className="p-3 bg-white border-b border-gray-200 shadow-sm overflow-x-auto whitespace-nowrap custom-scrollbar">
                        <div className="flex space-x-3">
                            {categoryButtons.map(cat => (
                                <button 
                                    key={cat.id}
                                    onClick={() => setActiveCategory(cat.id)}
                                    className={`px-5 py-2 rounded shadow-sm text-sm font-bold transition-all hover:shadow-md flex items-center gap-2 ${activeCategory === cat.id ? 'ring-2 ring-offset-1 ring-gray-400' : ''} ${cat.color}`}
                                >
                                    {cat.icon && <span>{cat.icon}</span>}
                                    <span>{cat.name}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Product Grid */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {catalogError && (
                            <div className="p-3 bg-red-50 border border-red-200 text-sm text-red-700 rounded">
                                Error cargando catálogo: {catalogError}
                            </div>
                        )}
                        {catalogLoading && (
                            <div className="p-3 bg-white border border-gray-200 rounded text-sm text-gray-600 shadow-sm">
                                Cargando productos...
                            </div>
                        )}
                        {!catalogLoading && filteredProducts.length === 0 && (
                            <div className="p-6 bg-white border border-dashed border-gray-300 rounded text-center text-gray-500">
                                No hay productos en esta categoría.
                            </div>
                        )}
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                            {filteredProducts.map(product => (
                                <div 
                                    key={product.id}
                                    onClick={() => addToCart(product)}
                                    className="bg-white rounded-md overflow-hidden shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer group relative flex flex-col h-[180px]"
                                >
                                    {/* Price Tag */}
                                    <div className="absolute top-1 right-1 bg-green-600 text-white text-sm font-bold px-2 py-1 rounded z-20 shadow-sm">
                                        S/. {product.price.toFixed(2)}
                                    </div>
                                    
                                    {/* Image */}
                                    <div className="absolute inset-0 w-full h-full bg-gray-100">
                                        <img 
                                            src={product.image_url || FALLBACK_IMG} 
                                            alt={product.name}
                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                            loading="lazy"
                                            decoding="async"
                                            referrerPolicy="no-referrer"
                                            crossOrigin="anonymous"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).src = FALLBACK_IMG;
                                            }}
                                        />
                                    </div>
                                    
                                    {/* Name Overlay */}
                                    <div className="absolute bottom-0 w-full bg-white/80 backdrop-blur-[1px] p-2 border-t border-gray-100/50 z-10">
                                        <h3 className="text-lg font-bold text-gray-900 leading-tight truncate">
                                            {product.name}
                                        </h3>
                                        <p className="text-[11px] text-gray-600">
                                            Stock: {product.stock.toFixed(2)} {product.unit ?? 'kg'}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </>
        )}

        {/* VIEW: PAYMENT SCREEN */}
        {view === 'payment' && (
            <div className="w-full h-full flex animate-in fade-in duration-200">
                {/* Payment Methods Sidebar (Left) */}
                <div className="w-[320px] bg-white border-r border-gray-300 flex flex-col p-4 space-y-3">
                    <h3 className="text-gray-500 text-sm font-bold uppercase mb-2">Métodos de Pago</h3>
                    
                    <button 
                        onClick={() => setPaymentMethod('efectivo')}
                        className={`flex items-center p-4 rounded border transition-all ${paymentMethod === 'efectivo' ? 'border-green-500 bg-green-50 text-green-700 shadow-md' : 'border-gray-200 hover:bg-gray-50 text-gray-700'}`}
                    >
                        <Banknote className="mr-3" />
                        <span className="font-bold">Efectivo</span>
                    </button>

                    <button 
                        onClick={() => setPaymentMethod('yape')}
                        className={`flex items-center p-4 rounded border transition-all ${paymentMethod === 'yape' ? 'border-[#742284] bg-[#f3e5f5] text-[#742284] shadow-md' : 'border-gray-200 hover:bg-gray-50 text-gray-700'}`}
                    >
                        <div className="w-6 h-6 rounded bg-[#742284] flex items-center justify-center mr-3 text-white">
                            <Smartphone size={14} />
                        </div>
                        <span className="font-bold">Yape</span>
                    </button>

                    <button 
                        onClick={() => setPaymentMethod('plin')}
                        className={`flex items-center p-4 rounded border transition-all ${paymentMethod === 'plin' ? 'border-[#00C9E0] bg-[#e0f7fa] text-[#0097a7] shadow-md' : 'border-gray-200 hover:bg-gray-50 text-gray-700'}`}
                    >
                         <div className="w-6 h-6 rounded bg-[#00C9E0] flex items-center justify-center mr-3 text-white">
                            <Smartphone size={14} />
                        </div>
                        <span className="font-bold">Plin</span>
                    </button>

                    <button 
                        onClick={() => setPaymentMethod('tarjeta')}
                        className={`flex items-center p-4 rounded border transition-all ${paymentMethod === 'tarjeta' ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-md' : 'border-gray-200 hover:bg-gray-50 text-gray-700'}`}
                    >
                        <CreditCard className="mr-3" />
                        <span className="font-bold">Tarjeta</span>
                    </button>
                </div>

                {/* Payment Detail & Numpad (Right) */}
                <div className="flex-1 flex flex-col bg-gray-50">
                    {/* Amount Display */}
                    <div className="flex-1 flex flex-col items-center pt-16 px-20">
                        {/* Big Total centered top */}
                        <div className="text-[64px] font-bold text-gray-700 tracking-tight leading-none mb-12">
                            S/ <span className="text-gray-800">{cartTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        
                        {/* Payment Lines Container */}
                        <div className="w-full max-w-3xl space-y-4">
                            
                            {/* Render Effective Line if entered */}
                            {tenderedValue > 0 && (
                                <div className="flex items-center justify-between bg-[#E0F2F1] border border-[#80CBC4] rounded-md px-6 py-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                    <span className="text-xl font-medium text-gray-700">Efectivo</span>
                                    <div className="flex items-center gap-4">
                                        <span className="text-2xl font-bold text-[#1B5E20]">
                                            S/ {tenderedValue.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                        <button 
                                            onClick={() => setTenderAmount('')}
                                            className="text-red-500 hover:text-red-700 transition-colors"
                                        >
                                            <X size={24} />
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Change / Remaining Line */}
                            {tenderedValue > 0 && (
                                <div className="flex items-center justify-between px-6 py-2">
                                    <span className={`text-xl font-medium ${isChange ? 'text-red-500' : 'text-gray-500'}`}>
                                        {isChange ? 'Vuelto' : 'Restante'}
                                    </span>
                                    <span className={`text-2xl font-bold ${isChange ? 'text-red-500' : 'text-gray-800'}`}>
                                        S/ {isChange ? '-' : ''}{Math.abs(difference).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                </div>
                            )}
                            
                            {/* Placeholder/Hint if no input yet */}
                            {tenderedValue === 0 && (
                                <div className="text-center text-gray-400 mt-10">
                                    Ingrese el monto en efectivo
                                </div>
                            )}

                        </div>
                    </div>

                    {/* Controls Area */}
                    <div className="h-[450px] w-full max-w-4xl mx-auto flex flex-col p-4">

                        {/* Numpad */}
                        <div className="flex-1 grid grid-cols-4 gap-3 mb-3">
                            <button onClick={() => handleTenderInput('1')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">1</button>
                            <button onClick={() => handleTenderInput('2')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">2</button>
                            <button onClick={() => handleTenderInput('3')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">3</button>
                            <button onClick={() => handleQuickCash(10)} className="bg-[#C8E6C9] rounded shadow-sm text-xl font-bold text-green-800 hover:bg-[#A5D6A7] border border-green-200">+10</button>
                            
                            <button onClick={() => handleTenderInput('4')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">4</button>
                            <button onClick={() => handleTenderInput('5')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">5</button>
                            <button onClick={() => handleTenderInput('6')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">6</button>
                            <button onClick={() => handleQuickCash(20)} className="bg-[#C8E6C9] rounded shadow-sm text-xl font-bold text-green-800 hover:bg-[#A5D6A7] border border-green-200">+20</button>
                            
                            <button onClick={() => handleTenderInput('7')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">7</button>
                            <button onClick={() => handleTenderInput('8')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">8</button>
                            <button onClick={() => handleTenderInput('9')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">9</button>
                            <button onClick={() => handleQuickCash(50)} className="bg-[#C8E6C9] rounded shadow-sm text-xl font-bold text-green-800 hover:bg-[#A5D6A7] border border-green-200">+50</button>
                            
                              {/* Fila final CENTRADA -> 3 columnas vacías */}
                              <div></div>  
                        {/* Updated Buttons Colors to Match POS */}
                            <button onClick={() => handleTenderInput('0')} className="bg-white rounded shadow-sm text-2xl font-medium text-gray-700 hover:bg-gray-50 border border-gray-200">0</button>
                            <button onClick={() => handleTenderInput('.')} className="bg-[#C1E1C1] rounded shadow-sm text-2xl font-bold text-gray-800 hover:bg-[#a8d8a8] border border-[#a8d8a8]"> , </button>
                            <button onClick={() => handleTenderInput('backspace')} className="bg-[#98FB98] rounded shadow-sm text-gray-800 hover:bg-[#80e680] border border-[#80e680] flex items-center justify-center">
                                <Delete />
                            </button>
                        </div>
                    

                        {/* Bottom Actions */}
                        <div className="flex gap-4 h-14">
                            <button 
                                onClick={() => setView('pos')}
                                className="flex-1 bg-white border border-gray-300 text-gray-700 font-bold rounded shadow-sm hover:bg-gray-50 flex items-center justify-center gap-2"
                            >
                                <ArrowLeft size={20} />
                                Regresar
                            </button>
                            <button 
                                onClick={recordSale}
                                disabled={cart.length === 0 || recordingSale}
                                className="flex-[2] bg-[#704559] text-white font-bold rounded shadow-md hover:bg-[#5a3748] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                <CheckCircle size={20} />
                                {recordingSale ? 'Guardando...' : 'Validar'}
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        )}

        {/* VIEW: RECEIPT SCREEN */}
        {view === 'receipt' && (
            <div className="w-full h-full flex animate-in zoom-in-95 duration-300 bg-gray-100">
                
                {/* Left Panel: Success & Actions */}
                <div className="w-1/2 flex flex-col items-center justify-center p-8 border-r border-gray-200 bg-white z-10 shadow-lg">
                    
                    <div className="w-full max-w-md space-y-8">
                        {/* Success Card */}
                        <div className="bg-[#e8f5e9] border border-[#a5d6a7] rounded-lg p-6 text-center shadow-sm">
                            <div className="w-16 h-16 bg-[#2e7d32] rounded-full flex items-center justify-center mx-auto mb-4 shadow-md">
                                <Check size={32} className="text-white" strokeWidth={4} />
                            </div>
                            <h2 className="text-2xl font-bold text-[#1b5e20] mb-1">Pago exitoso</h2>
                            <p className="text-3xl font-bold text-gray-800 mt-2">
                                S/ {cartTotal.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                        </div>

                        {/* Actions */}
                        <div className="space-y-3">
                            <button 
                                onClick={() => window.print()}
                                className="w-full py-3 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold rounded flex items-center justify-center gap-2 transition-colors"
                            >
                                <Printer size={20} />
                                Imprimir recibo completo
                            </button>
                        </div>
                    </div>

                     {/* Bottom Action */}
                     <div className="mt-auto w-full">
                        <button 
                            onClick={resetOrder}
                            className="w-full py-4 bg-[#704559] hover:bg-[#5a3748] text-white text-xl font-bold rounded shadow-md transition-transform active:scale-[0.99]"
                        >
                            Nueva orden
                        </button>
                     </div>

                </div>

                {/* Right Panel: Receipt Preview */}
                <div className="w-1/2 bg-gray-100 flex items-center justify-center p-8 overflow-y-auto">
                    <div className="bg-white w-[380px] shadow-2xl py-8 px-6 text-sm font-mono text-gray-700 relative">
                        {/* Paper Torn Edge Effect (Top/Bottom) - CSS visual trick or simple shadow */}
                        
                        {/* Logo Area */}
                        <div className="flex flex-col items-center mb-6">
                            <div className="flex items-center gap-1 mb-1">
                                <ShoppingCart className="text-[#8bc34a] fill-[#8bc34a]" size={28} />
                                <span className="text-3xl font-black tracking-tight flex">
                                    <span className="text-[#2e7d32]">y</span>
                                    <span className="text-[#4caf50]">app</span>
                                    <span className="text-[#cddc39]">i</span>
                                    <span className="text-[#8bc34a]">ta</span>
                                </span>
                            </div>
                            <div className="text-center text-xs text-gray-500 space-y-0.5">
                                <p>Tel: +51 987 654 321</p>
                                <p>admin@yappita.com</p>
                                <p>http://yappita.com</p>
                            </div>
                        </div>

                        {/* Meta Info */}
                        <div className="text-center mb-4 border-b border-dashed border-gray-300 pb-4">
                            <p className="mb-1">Atendido por: <span className="font-bold">Cajero 01</span></p>
                            <h3 className="text-2xl font-bold text-gray-800">101</h3>
                        </div>

                        {/* Line Items */}
                        <div className="space-y-3 mb-6 border-b border-dashed border-gray-300 pb-6">
                            {cart.map((item, idx) => {
                              const unitLabel = item.product.unit ?? 'kg';
                              return (
                                <div key={idx}>
                                    <div className="flex justify-between font-bold">
                                        <span>{item.product.name}</span>
                                        <span>S/ {(item.product.price * item.qty).toFixed(2)}</span>
                                    </div>
                                    <div className="text-xs text-gray-500">
                                        {item.qty.toFixed(3)} x S/ {item.product.price.toFixed(2)} / {unitLabel}
                                    </div>
                                </div>
                              );
                            })}
                        </div>

                        {/* Totals */}
                        <div className="space-y-1 mb-6 border-b border-dashed border-gray-300 pb-6">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span>S/ {cartTotal.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between text-gray-400 text-xs">
                                <span>0% IGV</span>
                                <span>S/ 0.00</span>
                            </div>
                            <div className="flex justify-between text-xl font-bold text-gray-900 mt-2 pt-2 border-t border-gray-200">
                                <span>TOTAL</span>
                                <span>S/ {cartTotal.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Payment Info */}
                        <div className="space-y-1 text-xs mb-8">
                            <div className="flex justify-between">
                                <span>Efectivo</span>
                                <span>S/ {tenderedValue.toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Vuelto</span>
                                <span>S/ -{changeAmount.toFixed(2)}</span>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="text-center text-[10px] text-gray-400">
                            <p>Con la tecnología de Yappita POS</p>
                            <p className="mt-1">{new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}</p>
                            <p>Orden 00001-005-0001</p>
                        </div>

                    </div>
                </div>

            </div>
        )}

        {view === 'sales' && (
            <div className="w-full h-full bg-gray-50 p-8 overflow-y-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="max-w-5xl mx-auto">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-2xl font-bold text-gray-800">Mis ventas</h2>
                        <button 
                            onClick={() => setView('pos')}
                            className="px-4 py-2 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                            Volver al POS
                        </button>
                    </div>
                    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
                        {salesLoading && (
                            <div className="p-4 text-sm text-gray-500 border-b border-gray-100">Cargando ventas...</div>
                        )}
                        <table className="w-full text-left">
                            <thead className="bg-gray-100 border-b border-gray-200">
                                <tr>
                                    <th className="p-4 font-semibold text-gray-600">ID</th>
                                    <th className="p-4 font-semibold text-gray-600">Fecha</th>
                                    {isAdmin && <th className="p-4 font-semibold text-gray-600">Cajero</th>}
                                    <th className="p-4 font-semibold text-gray-600">Método</th>
                                    <th className="p-4 font-semibold text-gray-600">Total</th>
                                    <th className="p-4 font-semibold text-gray-600">Detalle</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {sales.length === 0 ? (
                                    <tr>
                                        <td colSpan={isAdmin ? 6 : 5} className="p-6 text-center text-gray-500">
                                            {salesLoading ? 'Cargando ventas...' : 'No hay ventas registradas.'}
                                        </td>
                                    </tr>
                                ) : (
                                    sales.map((s: any) => (
                                        <tr key={s.id} className="hover:bg-gray-50">
                                            <td className="p-4 text-gray-500">#{s.id}</td>
                                            <td className="p-4 text-sm text-gray-700">{new Date(s.created_at).toLocaleString()}</td>
                                            {isAdmin && (
                                              <td className="p-4 text-sm text-gray-700">
                                                {s.profiles?.email ?? '—'}
                                              </td>
                                            )}
                                            <td className="p-4 text-sm text-gray-700 capitalize">{s.payment_method}</td>
                                            <td className="p-4 text-sm font-bold text-gray-900">S/. {Number(s.total).toFixed(2)}</td>
                                            <td className="p-4 text-xs text-gray-600">
                                                {Array.isArray(s.sales_detail) && s.sales_detail.length > 0 ? (
                                                    <div className="space-y-1">
                                                        {s.sales_detail.slice(0,3).map((d: any, idx: number) => (
                                                            <div key={idx} className="flex justify-between">
                                                                <span>#{d.product_id}</span>
                                                                <span>{Number(d.quantity).toFixed(2)} x S/. {Number(d.unit_price).toFixed(2)}</span>
                                                            </div>
                                                        ))}
                                                        {s.sales_detail.length > 3 && (
                                                            <div className="text-gray-400">+{s.sales_detail.length - 3} más</div>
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
            </div>
        )}

        {view === 'cash' && (
            <div className="w-full h-full bg-gray-50 p-8 overflow-y-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="max-w-4xl mx-auto">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-2xl font-bold text-gray-800">Movimientos de caja</h2>
                        <div className="flex gap-3">
                            <button 
                                onClick={loadCashMovements}
                                className="px-4 py-2 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                                disabled={cashLoading}
                            >
                                {cashLoading ? 'Actualizando...' : 'Actualizar'}
                            </button>
                            <button 
                                onClick={() => setView('pos')}
                                className="px-4 py-2 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                            >
                                Volver al POS
                            </button>
                        </div>
                    </div>
                    {cashSummary && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <div className="bg-white rounded-lg shadow border border-gray-200 p-4">
                          <p className="text-sm text-gray-500">Total vendido hoy</p>
                          <p className="text-3xl font-bold text-gray-900 mt-1">S/. {cashSummary.total_vendido.toFixed(2)}</p>
                        </div>
                        <div className="bg-white rounded-lg shadow border border-gray-200 p-4 md:col-span-2">
                          <p className="text-sm font-semibold text-gray-600 mb-2">Por forma de pago</p>
                          <div className="flex flex-wrap gap-2">
                            {paymentTotals.length === 0 && (
                              <span className="text-sm text-gray-500">Sin operaciones hoy</span>
                            )}
                            {paymentTotals.map(({ method, total }) => (
                              <span
                                key={method}
                                className="px-3 py-1.5 rounded-full bg-gray-100 text-gray-700 text-sm font-semibold"
                              >
                                {method}: S/. {total.toFixed(2)}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
                        {cashMovements.length === 0 ? (
                            <div className="p-6 text-center text-gray-500">
                                {cashLoading ? 'Cargando movimientos...' : 'Aún no hay movimientos registrados.'}
                            </div>
                        ) : (
                            <table className="w-full text-left">
                                <thead className="bg-gray-100 border-b border-gray-200">
                                    <tr>
                                        <th className="p-4 font-semibold text-gray-600">Tipo</th>
                                        <th className="p-4 font-semibold text-gray-600">Monto</th>
                                        <th className="p-4 font-semibold text-gray-600">Nota</th>
                                        <th className="p-4 font-semibold text-gray-600">Usuario</th>
                                        <th className="p-4 font-semibold text-gray-600">Fecha</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {cashMovements.map((movement: any) => (
                                        <tr key={movement.id} className="hover:bg-gray-50">
                                            <td className="p-4 text-sm font-semibold capitalize text-gray-800">{movement.type}</td>
                                            <td className="p-4 text-sm font-bold text-gray-900">S/. {Number(movement.amount).toFixed(2)}</td>
                                            <td className="p-4 text-sm text-gray-600">{movement.note || '—'}</td>
                                            <td className="p-4 text-xs text-gray-500">{movement.user_id?.slice(0, 8)}...</td>
                                            <td className="p-4 text-sm text-gray-700">{new Date(movement.created_at).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* VIEW: BACKEND (Inventory Management) */}
        {view === 'backend' && (
            <div className="w-full h-full bg-gray-50 p-8 overflow-y-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="max-w-6xl mx-auto">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800">Gestión de Inventario (Temporal)</h2>
                            <p className="text-gray-500">Cargue imágenes personalizadas; se guardan en Supabase Storage.</p>
                        </div>
                        <button 
                            onClick={() => setView('pos')}
                            className="px-4 py-2 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                            Volver al POS
                        </button>
                    </div>

                    <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
                        {/* Formulario simple para crear producto */}
                        <div className="p-4 border-b border-gray-200 flex flex-wrap gap-3 items-end">
                            <div className="flex flex-col">
                                <span className="text-xs font-semibold text-gray-600 mb-1">Nombre</span>
                                <input
                                    id="new-product-name"
                                    className="border border-gray-300 rounded px-2 py-1 text-sm"
                                    placeholder="Nuevo producto"
                                />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-xs font-semibold text-gray-600 mb-1">Precio</span>
                                <input
                                    id="new-product-price"
                                    type="number"
                                    step="0.01"
                                    className="border border-gray-300 rounded px-2 py-1 text-sm"
                                    placeholder="0.00"
                                />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-xs font-semibold text-gray-600 mb-1">Categoría (ID)</span>
                                <input
                                    id="new-product-category"
                                    type="number"
                                    className="border border-gray-300 rounded px-2 py-1 text-sm"
                                    placeholder="1"
                                />
                            </div>
                            <button
                                onClick={async () => {
                                    const nameInput = document.getElementById('new-product-name') as HTMLInputElement | null;
                                    const priceInput = document.getElementById('new-product-price') as HTMLInputElement | null;
                                    const catInput = document.getElementById('new-product-category') as HTMLInputElement | null;
                                    const name = nameInput?.value.trim() ?? '';
                                    const price = Number(priceInput?.value ?? 0);
                                    const categoryId = catInput?.value ? Number(catInput.value) : null;
                                    if (!name || !price) {
                                        alert('Nombre y precio son obligatorios');
                                        return;
                                    }
                                    const sku = buildSku(name);
                                    const { error } = await supabase.from('products').insert({
                                        name,
                                        price,
                                        category_id: categoryId,
                                        sku,
                                    });
                                    if (error) {
                                        alert('No se pudo crear el producto: ' + error.message);
                                        return;
                                    }
                                    if (nameInput) nameInput.value = '';
                                    if (priceInput) priceInput.value = '';
                                    if (catInput) catInput.value = '';
                                    await refreshCatalog();
                                }}
                                className="px-4 py-2 bg-[#704559] text-white text-sm font-semibold rounded hover:bg-[#5a3748]"
                            >
                                Agregar producto
                            </button>
                        </div>

                        <table className="w-full text-left">
                            <thead className="bg-gray-100 border-b border-gray-200">
                                <tr>
                                    <th className="p-4 font-semibold text-gray-600 w-20">ID</th>
                                    <th className="p-4 font-semibold text-gray-600 w-24">Imagen</th>
                                    <th className="p-4 font-semibold text-gray-600">Producto</th>
                                    <th className="p-4 font-semibold text-gray-600 w-32">Precio</th>
                                    <th className="p-4 font-semibold text-gray-600">Categoría</th>
                                    <th className="p-4 font-semibold text-gray-600 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {products.map((product) => (
                                    <tr key={product.id} className="hover:bg-gray-50">
                                        <td className="p-4 text-gray-500">#{product.id}</td>
                                        <td className="p-4">
                                            <div className="w-12 h-12 rounded bg-gray-200 border border-gray-300 overflow-hidden relative">
                                                 <img 
                                                    src={product.image_url || FALLBACK_IMG} 
                                                    alt={product.name} 
                                                    className="w-full h-full object-cover" 
                                                    loading="lazy"
                                                    decoding="async"
                                                    referrerPolicy="no-referrer"
                                                    crossOrigin="anonymous"
                                                    onError={(e) => {
                                                        (e.target as HTMLImageElement).src = FALLBACK_IMG;
                                                    }}
                                                />
                                            </div>
                                        </td>
                                        <td className="p-4 font-medium text-gray-800">
                                            <input
                                                defaultValue={product.name}
                                                className="border border-gray-300 rounded px-2 py-1 text-sm w-full"
                                                onBlur={async (e) => {
                                                    const value = e.target.value.trim();
                                                    if (!value || value === product.name) return;
                                                    const { error } = await supabase
                                                      .from('products')
                                                      .update({ name: value })
                                                      .eq('id', product.id);
                                                    if (error) {
                                                        alert('No se pudo actualizar el producto: ' + error.message);
                                                        e.target.value = product.name;
                                                    } else {
                                                        await loadProducts();
                                                    }
                                                }}
                                            />
                                        </td>
                                        <td className="p-4 text-sm text-gray-800">
                                            <input
                                                type="number"
                                                step="0.01"
                                                defaultValue={product.price.toFixed(2)}
                                                className="border border-gray-300 rounded px-2 py-1 text-sm w-28"
                                                onBlur={async (e) => {
                                                    const value = Number(e.target.value || 0);
                                                    if (!value || value === product.price) return;
                                                    const { error } = await supabase
                                                      .from('products')
                                                      .update({ price: value })
                                                      .eq('id', product.id);
                                                    if (error) {
                                                        alert('No se pudo actualizar el precio: ' + error.message);
                                                        e.target.value = product.price.toFixed(2);
                                                    } else {
                                                        await loadProducts();
                                                    }
                                                }}
                                            />
                                        </td>
                                        <td className="p-4 text-sm text-gray-500 capitalize">
                                            <select
                                                defaultValue={product.category_id ?? ''}
                                                className="border border-gray-300 rounded px-2 py-1 text-sm"
                                                onChange={async (e) => {
                                                    const newId = e.target.value ? Number(e.target.value) : null;
                                                    const { error } = await supabase
                                                      .from('products')
                                                      .update({ category_id: newId })
                                                      .eq('id', product.id);
                                                    if (error) {
                                                        alert('No se pudo actualizar la categoría: ' + error.message);
                                                        e.target.value = String(product.category_id ?? '');
                                                    } else {
                                                        await loadProducts();
                                                    }
                                                }}
                                            >
                                                <option value="">Sin categoría</option>
                                                {categories.map((cat) => (
                                                    <option key={cat.id} value={cat.id}>
                                                        {cat.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td className="p-4 text-right space-x-2">
                                            <label className={`inline-flex items-center gap-2 px-3 py-1.5 ${uploadingProductId === product.id ? 'bg-blue-100 text-blue-400' : 'bg-blue-50 text-blue-600 hover:bg-blue-100'} rounded border border-blue-100 cursor-pointer transition-colors text-sm font-medium`}>
                                                <Upload size={16} />
                                                {uploadingProductId === product.id ? 'Subiendo...' : 'Cambiar Foto'}
                                                <input 
                                                    type="file" 
                                                    accept="image/*" 
                                                    className="hidden" 
                                                    onChange={(e) => handleImageUpload(product.id, e)}
                                                />
                                            </label>
                                            <button
                                                onClick={async () => {
                                                    if (!confirm('¿Eliminar este producto? Esta acción no se puede deshacer.')) return;
                                                    const { error } = await supabase
                                                      .from('products')
                                                      .delete()
                                                      .eq('id', product.id);
                                                    if (error) {
                                                        alert('No se pudo eliminar el producto: ' + error.message);
                                                    } else {
                                                        await refreshCatalog();
                                                    }
                                                }}
                                                className="inline-flex items-center px-3 py-1.5 bg-red-50 text-red-600 border border-red-100 rounded text-sm hover:bg-red-100 font-medium"
                                            >
                                                <Delete className="w-4 h-4 mr-1" />
                                                Eliminar
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};

export default DashboardLayout;
