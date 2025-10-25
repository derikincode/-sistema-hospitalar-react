import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Package, Edit3, Trash2, Search, Eye, RefreshCw, FileDown, FileUp, LogOut, Shield, Users, Filter, X, Database, HardDrive, Activity, Settings, TrendingUp, TrendingDown, CheckSquare, Square, ChevronDown, ChevronUp, MoreVertical, Star, Download, Grid, List } from 'lucide-react';
import ProductForm from './ProductForm';
import ProductView from './ProductView';
import SupabaseStatusPanel from './SupabaseStatusPanel';
import databaseService from '../services/DatabaseService';

const ProductManager = ({ currentUser, onLogout, showNotification, dbConnectionStatus }) => {
  const [products, setProducts] = useState([]);
  const [currentPage, setCurrentPage] = useState('list');
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewingProduct, setViewingProduct] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dbStats, setDbStats] = useState(null);
  const [showDbStatus, setShowDbStatus] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [storageInfo, setStorageInfo] = useState(null);
  const [connectionLatency, setConnectionLatency] = useState(null);
  const [showDetailedStatus, setShowDetailedStatus] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [sortConfig, setSortConfig] = useState({ key: 'createdAt', direction: 'desc' });
  const [viewMode, setViewMode] = useState('table'); // 'table' ou 'grid'
  
  const [filters, setFilters] = useState({
    marca: '',
    hasImages: ''
  });
  const [showFilters, setShowFilters] = useState(false);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    try {
      const loadedProducts = await databaseService.getAllProducts();
      setProducts(loadedProducts);
      console.log(`Carregados ${loadedProducts.length} produtos do Supabase`);
    } catch (error) {
      console.error('Erro ao carregar produtos:', error);
      showNotification('Erro ao carregar produtos do banco de dados', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [showNotification]);

  const loadStats = useCallback(async () => {
    try {
      const stats = await databaseService.getStats();
      setDbStats(stats);
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error);
    }
  }, []);

  const checkStorageInfo = useCallback(async () => {
    try {
      const totalImages = products.reduce((sum, p) => sum + (p.fotos ? p.fotos.length : 0), 0);
      const estimatedStoragePerImage = 500;
      const totalEstimatedStorage = totalImages * estimatedStoragePerImage;
      
      const freeLimit = 500 * 1024;
      const usagePercentage = (totalEstimatedStorage / freeLimit) * 100;

      setStorageInfo({
        totalImages,
        estimatedStorage: totalEstimatedStorage,
        freeLimit,
        usagePercentage: Math.min(usagePercentage, 100),
        remainingStorage: Math.max(freeLimit - totalEstimatedStorage, 0)
      });
    } catch (error) {
      console.error('Erro ao calcular informações de armazenamento:', error);
    }
  }, [products]);

  const checkConnectionLatency = useCallback(async () => {
    try {
      const startTime = Date.now();
      await databaseService.testConnection();
      const endTime = Date.now();
      setConnectionLatency(endTime - startTime);
    } catch (error) {
      setConnectionLatency(null);
    }
  }, []);

  useEffect(() => {
    loadProducts();
    loadStats();
    checkConnectionLatency();
  }, [loadProducts, loadStats, checkConnectionLatency]);

  useEffect(() => {
    if (products.length > 0) {
      checkStorageInfo();
    }
  }, [products, checkStorageInfo]);

  const handleLogout = () => {
    if (window.confirm('Tem certeza que deseja sair do sistema?')) {
      onLogout();
    }
  };

  const handleSaveProduct = async (productData) => {
    try {
      if (editingProduct) {
        const updatedProduct = await databaseService.updateProduct({
          ...productData,
          id: editingProduct.id
        });
        
        setProducts(prev => prev.map(product => 
          product.id === editingProduct.id ? updatedProduct : product
        ));
      } else {
        const newProduct = await databaseService.addProduct(productData);
        setProducts(prev => [newProduct, ...prev]);
      }
      
      setEditingProduct(null);
      setCurrentPage('list');
      loadStats();
      
      const message = editingProduct ? 'Produto atualizado com sucesso!' : 'Produto cadastrado com sucesso!';
      showNotification(message, 'success');
    } catch (error) {
      console.error('Erro ao salvar produto:', error);
      showNotification('Erro ao salvar produto no banco de dados', 'error');
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    setCurrentPage('form');
  };

  const handleDelete = async (id) => {
    if (window.confirm('Tem certeza que deseja excluir este produto?')) {
      try {
        await databaseService.deleteProduct(id);
        setProducts(prev => prev.filter(product => product.id !== id));
        setSelectedProducts(prev => prev.filter(pid => pid !== id));
        
        if (currentPage === 'view') {
          setCurrentPage('list');
        }
        
        loadStats();
        showNotification('Produto excluído com sucesso!', 'success');
      } catch (error) {
        console.error('Erro ao excluir produto:', error);
        showNotification('Erro ao excluir produto do banco de dados', 'error');
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedProducts.length === 0) return;
    
    if (window.confirm(`Tem certeza que deseja excluir ${selectedProducts.length} produto(s)?`)) {
      try {
        await Promise.all(selectedProducts.map(id => databaseService.deleteProduct(id)));
        setProducts(prev => prev.filter(product => !selectedProducts.includes(product.id)));
        setSelectedProducts([]);
        loadStats();
        showNotification(`${selectedProducts.length} produto(s) excluído(s) com sucesso!`, 'success');
      } catch (error) {
        console.error('Erro ao excluir produtos:', error);
        showNotification('Erro ao excluir produtos', 'error');
      }
    }
  };

  const handleExportData = async () => {
    try {
      const jsonData = await databaseService.exportProducts();
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `produtos-hospital-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      showNotification('Dados exportados com sucesso!', 'success');
    } catch (error) {
      console.error('Erro ao exportar dados:', error);
      showNotification('Erro ao exportar dados', 'error');
    }
  };

  const handleImportData = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const count = await databaseService.importProducts(e.target.result);
        await loadProducts();
        await loadStats();
        showNotification(`${count} produtos importados com sucesso!`, 'success');
      } catch (error) {
        console.error('Erro ao importar dados:', error);
        showNotification('Erro ao importar dados. Verifique o formato do arquivo.', 'error');
      }
    };
    reader.readAsText(file);
    
    event.target.value = '';
  };

  const refreshData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([
        loadProducts(),
        loadStats(),
        checkConnectionLatency()
      ]);
      showNotification('Dados atualizados!', 'success');
    } catch (error) {
      console.error('Erro ao atualizar dados:', error);
      showNotification('Erro ao atualizar alguns dados', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getStorageStatus = () => {
    if (!storageInfo) return { color: 'gray', text: 'Calculando...' };
    
    if (storageInfo.usagePercentage < 50) return { color: 'green', text: 'Baixo uso' };
    if (storageInfo.usagePercentage < 80) return { color: 'yellow', text: 'Uso moderado' };
    if (storageInfo.usagePercentage < 95) return { color: 'orange', text: 'Uso alto' };
    return { color: 'red', text: 'Limite próximo' };
  };

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const sortedProducts = React.useMemo(() => {
    const sorted = [...products].sort((a, b) => {
      if (sortConfig.key === 'createdAt' || sortConfig.key === 'updatedAt') {
        return sortConfig.direction === 'asc'
          ? new Date(a[sortConfig.key]) - new Date(b[sortConfig.key])
          : new Date(b[sortConfig.key]) - new Date(a[sortConfig.key]);
      }
      
      const aVal = String(a[sortConfig.key]).toLowerCase();
      const bVal = String(b[sortConfig.key]).toLowerCase();
      
      if (sortConfig.direction === 'asc') {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
    });
    return sorted;
  }, [products, sortConfig]);

  const filteredProducts = sortedProducts.filter(product => {
    const matchesSearch = product.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.codigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.marca.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesMarca = !filters.marca || product.marca === filters.marca;
    const matchesImages = !filters.hasImages || 
      (filters.hasImages === 'com' && product.fotos && product.fotos.length > 0) ||
      (filters.hasImages === 'sem' && (!product.fotos || product.fotos.length === 0));

    return matchesSearch && matchesMarca && matchesImages;
  });

  const clearAllFilters = () => {
    setSearchTerm('');
    setFilters({
      marca: '',
      hasImages: ''
    });
  };

  const toggleSelectAll = () => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  };

  const toggleSelectProduct = (id) => {
    setSelectedProducts(prev => 
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  const hasActiveFilters = searchTerm || filters.marca || filters.hasImages;
  const uniqueBrands = [...new Set(products.map(p => p.marca).filter(Boolean))].sort();

  const viewProduct = (product) => {
    setViewingProduct(product);
    setCurrentPage('view');
  };

  const goToNewProduct = () => {
    setEditingProduct(null);
    setCurrentPage('form');
  };

  const goBackToList = () => {
    setCurrentPage('list');
  };

  const storageStatus = getStorageStatus();

  // Calcula tendência de produtos (simulado)
  const productTrend = products.length > 0 ? '+12%' : '0%';
  const brandTrend = uniqueBrands.length > 0 ? '+5%' : '0%';

  if (currentPage === 'form') {
    return (
      <ProductForm
        editingProduct={editingProduct}
        products={products}
        onSave={handleSaveProduct}
        onCancel={goBackToList}
        databaseService={databaseService}
      />
    );
  }

  if (currentPage === 'view' && viewingProduct) {
    return (
      <ProductView
        viewingProduct={viewingProduct}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onBack={goBackToList}
        showNotification={showNotification}
        isAdmin={currentUser.role === 'admin'}
      />
    );
  }

  if (currentPage === 'list') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 px-4 py-2">
        <div className="w-full">
          {/* Header com Degradê - RESPONSIVO MELHORADO */}
          <div className="relative overflow-hidden bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-700 rounded-xl md:rounded-2xl shadow-2xl mb-4 md:mb-6">
            {/* Elementos decorativos */}
            <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 md:w-40 h-32 md:h-40 bg-white bg-opacity-10 rounded-full"></div>
            <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 md:w-48 h-40 md:h-48 bg-white bg-opacity-5 rounded-full"></div>
            <div className="absolute top-1/2 right-1/4 w-24 md:w-32 h-24 md:h-32 bg-white bg-opacity-5 rounded-full blur-2xl"></div>

            <div className="relative w-full px-3 sm:px-6 md:px-8 py-4 md:py-6">
              {/* Primeira linha: Logo e Título + Botões Mobile */}
              <div className="flex items-center justify-between mb-3 md:mb-0">
                <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-5 flex-1 min-w-0">
                  <div className="bg-white bg-opacity-20 backdrop-blur-sm p-2 sm:p-3 md:p-4 rounded-xl md:rounded-2xl shadow-lg transform hover:scale-105 transition-transform flex-shrink-0">
                    <Package className="w-5 h-5 sm:w-6 sm:h-6 md:w-8 md:h-8 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h1 className="text-base sm:text-xl md:text-2xl lg:text-3xl font-bold text-white mb-0.5 md:mb-1 truncate">
                      Sistema de Gestão Hospitalar
                    </h1>
                    <p className="text-xs sm:text-sm md:text-base text-blue-100 hidden sm:block truncate">
                      Controle inteligente de produtos e equipamentos médicos
                    </p>
                  </div>
                </div>

                {/* Botões Mobile (apenas em telas pequenas) */}
                <div className="flex md:hidden items-center space-x-2 flex-shrink-0">
                  <button
                    onClick={refreshData}
                    disabled={isLoading}
                    className={`p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-lg transition-all ${
                      isLoading ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    title="Atualizar dados"
                  >
                    <RefreshCw className={`w-5 h-5 ${isLoading ? 'animate-spin' : ''}`} />
                  </button>

                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center space-x-2 bg-white bg-opacity-20 hover:bg-opacity-30 px-3 py-2 rounded-lg transition-all backdrop-blur-sm"
                  >
                    {currentUser.role === 'admin' ? (
                      <Shield className="w-4 h-4 text-white" />
                    ) : (
                      <Users className="w-4 h-4 text-white" />
                    )}
                  </button>

                  <button
                    onClick={goToNewProduct}
                    className="bg-white text-blue-600 hover:bg-blue-50 p-2 rounded-lg transition-all shadow-lg flex items-center"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Segunda linha: Stats e Ações (Desktop) */}
              <div className="hidden md:flex items-center justify-between mt-4">
                <div className="flex items-center space-x-4 lg:space-x-6">
                  {/* Stats compactas */}
                  <div className="flex items-center space-x-2 bg-white bg-opacity-10 backdrop-blur-sm px-3 lg:px-4 py-2 rounded-xl">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      dbConnectionStatus === 'connected' ? 'bg-green-400 animate-pulse' : 'bg-red-400'
                    }`}></div>
                    <span className="text-white font-medium text-sm lg:text-base">{products.length} produtos</span>
                  </div>
                  {connectionLatency && (
                    <div className="flex items-center space-x-2 bg-white bg-opacity-10 backdrop-blur-sm px-3 lg:px-4 py-2 rounded-xl">
                      <Activity className="w-4 h-4 lg:w-5 lg:h-5 text-green-300" />
                      <span className="text-white font-medium text-sm lg:text-base">{connectionLatency}ms</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center space-x-2 lg:space-x-3">
                  {/* Botão Atualizar */}
                  <button
                    onClick={refreshData}
                    disabled={isLoading}
                    className={`p-2 lg:p-3 text-white hover:bg-white hover:bg-opacity-20 rounded-xl transition-all shadow-lg ${
                      isLoading ? 'opacity-50 cursor-not-allowed' : ''
                    }`}
                    title="Atualizar dados"
                  >
                    <RefreshCw className={`w-5 h-5 lg:w-6 lg:h-6 ${isLoading ? 'animate-spin' : ''}`} />
                  </button>

                  {/* Botões Admin */}
                  {currentUser.role === 'admin' && (
                    <>
                      <button
                        onClick={() => setShowDbStatus(!showDbStatus)}
                        className="p-2 lg:p-3 text-white hover:bg-white hover:bg-opacity-20 rounded-xl transition-all shadow-lg"
                        title="Painel administrativo"
                      >
                        <Database className="w-5 h-5 lg:w-6 lg:h-6" />
                      </button>

                      <button
                        onClick={() => setShowDetailedStatus(true)}
                        className="p-2 lg:p-3 text-white hover:bg-white hover:bg-opacity-20 rounded-xl transition-all shadow-lg"
                        title="Status detalhado"
                      >
                        <Settings className="w-5 h-5 lg:w-6 lg:h-6" />
                      </button>
                    </>
                  )}

                  <div className="h-8 lg:h-10 w-px bg-white bg-opacity-30"></div>

                  {/* User Badge */}
                  <button
                    onClick={() => setShowUserMenu(!showUserMenu)}
                    className="flex items-center space-x-2 lg:space-x-3 bg-white bg-opacity-20 hover:bg-opacity-30 px-3 lg:px-5 py-2 lg:py-3 rounded-xl transition-all backdrop-blur-sm shadow-lg"
                  >
                    {currentUser.role === 'admin' ? (
                      <Shield className="w-4 h-4 lg:w-5 lg:h-5 text-white" />
                    ) : (
                      <Users className="w-4 h-4 lg:w-5 lg:h-5 text-white" />
                    )}
                    <div className="text-left">
                      <p className="text-xs lg:text-sm font-bold text-white truncate max-w-[120px]">{currentUser.name}</p>
                      <p className="text-xs text-blue-100">{currentUser.role === 'admin' ? 'Admin' : 'Usuário'}</p>
                    </div>
                  </button>

                  {/* Botão Principal */}
                  <button
                    onClick={goToNewProduct}
                    className="bg-white text-blue-600 hover:bg-blue-50 px-4 lg:px-6 py-2 lg:py-3 rounded-xl flex items-center space-x-2 transition-all shadow-xl hover:shadow-2xl transform hover:-translate-y-1 font-bold"
                  >
                    <Plus className="w-5 h-5 lg:w-6 lg:h-6" />
                    <span className="font-bold text-sm lg:text-base">Novo Produto</span>
                  </button>
                </div>
              </div>

              {/* Stats Mobile (apenas em telas pequenas) */}
              <div className="flex md:hidden items-center justify-between mt-3 pt-3 border-t border-white border-opacity-20">
                <div className="flex items-center space-x-2 bg-white bg-opacity-10 backdrop-blur-sm px-3 py-1.5 rounded-lg flex-1 mr-2">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    dbConnectionStatus === 'connected' ? 'bg-green-400 animate-pulse' : 'bg-red-400'
                  }`}></div>
                  <span className="text-white font-medium text-xs truncate">{products.length} produtos</span>
                </div>
                {connectionLatency && (
                  <div className="flex items-center space-x-2 bg-white bg-opacity-10 backdrop-blur-sm px-3 py-1.5 rounded-lg">
                    <Activity className="w-3 h-3 text-green-300 flex-shrink-0" />
                    <span className="text-white font-medium text-xs">{connectionLatency}ms</span>
                  </div>
                )}
              </div>

              {showDbStatus && dbStats && currentUser.role === 'admin' && (
                <div className="mt-3 md:mt-4 bg-white bg-opacity-20 backdrop-blur-sm rounded-lg p-3 md:p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3 md:mb-4">
                    <h4 className="text-white font-semibold text-xs sm:text-sm flex items-center">
                      <Database className="w-3 h-3 sm:w-4 sm:h-4 mr-2" />
                      Painel Administrativo
                    </h4>
                    <div className="flex items-center space-x-2">
                      <span className="bg-red-500 bg-opacity-80 text-white px-2 py-0.5 sm:py-1 rounded-full text-xs font-bold">
                        ADMIN
                      </span>
                      <span className={`px-2 py-0.5 sm:py-1 rounded-full text-xs font-bold ${
                        dbConnectionStatus === 'connected' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
                      }`}>
                        SUPABASE
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3 md:gap-4 text-white mb-3 md:mb-4">
                    <div>
                      <p className="text-xs opacity-80 truncate">Produtos</p>
                      <p className="text-lg sm:text-xl md:text-2xl font-bold">{dbStats.totalProducts}</p>
                    </div>
                    <div>
                      <p className="text-xs opacity-80 truncate">Marcas</p>
                      <p className="text-lg sm:text-xl md:text-2xl font-bold">{dbStats.totalBrands}</p>
                    </div>
                    <div>
                      <p className="text-xs opacity-80 truncate">Imagens</p>
                      <p className="text-lg sm:text-xl md:text-2xl font-bold">{dbStats.totalImages}</p>
                    </div>
                  </div>

                  {storageInfo && (
                    <div className="bg-white bg-opacity-20 rounded-lg p-2 sm:p-3 mb-3 md:mb-4">
                      <div className="flex items-center justify-between mb-2 sm:mb-3">
                        <h5 className="text-white font-medium text-xs sm:text-sm flex items-center">
                          <HardDrive className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                          Armazenamento
                        </h5>
                        <span className={`text-xs font-medium text-${storageStatus.color}-300`}>
                          {storageStatus.text}
                        </span>
                      </div>

                      <div className="mb-2 sm:mb-3">
                        <div className="flex flex-col sm:flex-row sm:justify-between text-xs text-white mb-1 gap-1">
                          <span>Usado: {formatBytes(storageInfo.estimatedStorage * 1024)}</span>
                          <span>Limite: {formatBytes(storageInfo.freeLimit * 1024)}</span>
                        </div>
                        <div className="w-full bg-white bg-opacity-30 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full bg-gradient-to-r ${
                              storageInfo.usagePercentage < 50 ? 'from-green-400 to-green-500' :
                              storageInfo.usagePercentage < 80 ? 'from-yellow-400 to-yellow-500' :
                              storageInfo.usagePercentage < 95 ? 'from-orange-400 to-orange-500' :
                              'from-red-400 to-red-500'
                            }`}
                            style={{ width: `${storageInfo.usagePercentage}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-white opacity-80 mt-1">
                          {storageInfo.usagePercentage.toFixed(1)}% utilizado
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                    <button
                      onClick={handleExportData}
                      className="sm:flex-1 sm:min-w-[120px] bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-3 py-2 rounded-lg flex items-center justify-center space-x-2 transition-all text-xs sm:text-sm"
                    >
                      <FileDown className="w-3 h-3 sm:w-4 sm:h-4" />
                      <span>Exportar</span>
                    </button>

                    <label className="sm:flex-1 sm:min-w-[120px] bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-3 py-2 rounded-lg flex items-center justify-center space-x-2 transition-all cursor-pointer text-xs sm:text-sm">
                      <FileUp className="w-3 h-3 sm:w-4 sm:h-4" />
                      <span>Importar</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportData}
                        className="hidden"
                      />
                    </label>

                    <button
                      onClick={refreshData}
                      disabled={isLoading}
                      className={`col-span-2 sm:col-span-1 sm:w-auto bg-white bg-opacity-20 hover:bg-opacity-30 text-white px-3 py-2 rounded-lg flex items-center justify-center space-x-2 transition-all text-xs sm:text-sm ${
                        isLoading ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                    >
                      <RefreshCw className={`w-3 h-3 sm:w-4 sm:h-4 ${isLoading ? 'animate-spin' : ''}`} />
                      <span className="sm:hidden">Atualizar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Cards de Estatísticas - TAMANHO REDUZIDO */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 transform hover:-translate-y-1 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-gray-500 text-xs font-semibold uppercase tracking-wide mb-1">Total de Produtos</p>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-2xl font-bold text-gray-900">{products.length}</p>
                    <span className="flex items-center text-green-600 text-xs font-medium">
                      <TrendingUp className="w-3 h-3 mr-1" />
                      {productTrend}
                    </span>
                  </div>
                  <p className="text-green-600 text-xs mt-1.5 font-medium flex items-center">
                    <Package className="w-3 h-3 mr-1" />
                    Produtos cadastrados
                  </p>
                </div>
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-3 rounded-xl shadow-sm">
                  <Package className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 transform hover:-translate-y-1 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-gray-500 text-xs font-semibold uppercase tracking-wide mb-1">Marcas Diferentes</p>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-2xl font-bold text-gray-900">
                      {new Set(products.map(p => p.marca).filter(Boolean)).size}
                    </p>
                    <span className="flex items-center text-indigo-600 text-xs font-medium">
                      <TrendingUp className="w-3 h-3 mr-1" />
                      {brandTrend}
                    </span>
                  </div>
                  <p className="text-indigo-600 text-xs mt-1.5 font-medium flex items-center">
                    <div className="w-3 h-3 mr-1 bg-indigo-600 rounded-full"></div>
                    Fornecedores ativos
                  </p>
                </div>
                <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-3 rounded-xl shadow-sm">
                  <div className="w-6 h-6 text-white flex items-center justify-center font-bold text-lg">🏭</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-md hover:shadow-lg transition-all duration-300 p-4 transform hover:-translate-y-1 border border-gray-100">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="text-gray-500 text-xs font-semibold uppercase tracking-wide mb-1">Armazenamento</p>
                  <div className="flex items-baseline space-x-2">
                    <p className="text-2xl font-bold text-gray-900">
                      {storageInfo ? `${storageInfo.usagePercentage.toFixed(0)}%` : '...'}
                    </p>
                  </div>
                  <p className={`text-xs mt-1.5 font-medium text-${storageStatus.color}-600 flex items-center`}>
                    <HardDrive className="w-3 h-3 mr-1" />
                    {storageStatus.text}
                  </p>
                  {/* Mini barra de progresso */}
                  {storageInfo && (
                    <div className="mt-2 w-full bg-gray-200 rounded-full h-1">
                      <div 
                        className={`h-1 rounded-full bg-gradient-to-r ${
                          storageInfo.usagePercentage < 50 ? 'from-green-400 to-green-500' :
                          storageInfo.usagePercentage < 80 ? 'from-yellow-400 to-yellow-500' :
                          'from-red-400 to-red-500'
                        }`}
                        style={{ width: `${storageInfo.usagePercentage}%` }}
                      ></div>
                    </div>
                  )}
                </div>
                <div className={`bg-gradient-to-br from-${storageStatus.color}-500 to-${storageStatus.color}-600 p-3 rounded-xl shadow-sm`}>
                  <HardDrive className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          </div>

          {isLoading && (
            <div className="bg-white rounded-xl shadow-xl p-12 text-center">
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-gray-600">Carregando produtos do Supabase...</p>
                <p className="text-gray-500 text-sm mt-1">
                  {dbConnectionStatus === 'connected' ? 'Conectado ao banco na nuvem' : 'Verificando conexão...'}
                </p>
              </div>
            </div>
          )}

          {/* Lista de Produtos MELHORADA */}
          {!isLoading && products.length > 0 && (
            <div className="bg-white rounded-xl shadow-xl overflow-hidden border border-gray-100">
              <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <Package className="w-6 h-6 mr-3 text-blue-600" />
                      <h3 className="text-xl font-semibold text-gray-800">Lista de Produtos</h3>
                      {filteredProducts.length > 0 && (
                        <span className="ml-3 bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-medium">
                          {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'itens'}
                        </span>
                      )}
                    </div>

                    {/* Toggle View Mode */}
                    <div className="flex items-center space-x-1 bg-gray-200 rounded-lg p-1 lg:hidden">
                      <button
                        onClick={() => setViewMode('table')}
                        className={`p-1.5 rounded transition-all ${
                          viewMode === 'table' ? 'bg-white shadow-sm' : 'text-gray-600'
                        }`}
                      >
                        <List className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setViewMode('grid')}
                        className={`p-1.5 rounded transition-all ${
                          viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-gray-600'
                        }`}
                      >
                        <Grid className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex-1 max-w-2xl">
                    <div className="flex items-center space-x-2">
                      <div className="relative flex-1">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <Search className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                          type="text"
                          placeholder="Buscar por nome, código ou marca..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="block w-full pl-10 pr-10 py-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white hover:border-gray-400"
                        />
                        {searchTerm && (
                          <button
                            onClick={() => setSearchTerm('')}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`relative p-3 rounded-lg transition-all duration-200 flex items-center justify-center ${
                          hasActiveFilters
                            ? 'bg-blue-600 text-white shadow-lg'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        }`}
                        title={showFilters ? 'Ocultar filtros' : 'Mostrar filtros'}
                      >
                        <Filter className="w-5 h-5" />
                        {hasActiveFilters && (
                          <div className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
                            <span className="text-xs text-white font-bold">
                              {Object.values(filters).filter(Boolean).length + (searchTerm ? 1 : 0)}
                            </span>
                          </div>
                        )}
                      </button>

                      {/* Toggle View Desktop */}
                      <div className="hidden lg:flex items-center space-x-1 bg-gray-200 rounded-lg p-1">
                        <button
                          onClick={() => setViewMode('table')}
                          className={`p-2 rounded transition-all ${
                            viewMode === 'table' ? 'bg-white shadow-sm' : 'text-gray-600'
                          }`}
                          title="Visualização em tabela"
                        >
                          <List className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setViewMode('grid')}
                          className={`p-2 rounded transition-all ${
                            viewMode === 'grid' ? 'bg-white shadow-sm' : 'text-gray-600'
                          }`}
                          title="Visualização em grade"
                        >
                          <Grid className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Filtros */}
              {showFilters && (
                <div className="border-b border-gray-200 bg-gray-50 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-700 flex items-center">
                      <Filter className="w-4 h-4 mr-2" />
                      Filtros Avançados
                    </h4>
                    {hasActiveFilters && (
                      <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs font-medium">
                        {Object.values(filters).filter(Boolean).length + (searchTerm ? 1 : 0)} filtros ativos
                      </span>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Marca</label>
                      <select
                        value={filters.marca}
                        onChange={(e) => setFilters(prev => ({ ...prev, marca: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      >
                        <option value="">Todas as marcas</option>
                        {uniqueBrands.map(marca => (
                          <option key={marca} value={marca}>{marca}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Imagens</label>
                      <select
                        value={filters.hasImages}
                        onChange={(e) => setFilters(prev => ({ ...prev, hasImages: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                      >
                        <option value="">Todos os produtos</option>
                        <option value="com">Com imagens</option>
                        <option value="sem">Sem imagens</option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <button
                        onClick={clearAllFilters}
                        disabled={!hasActiveFilters}
                        className={`w-full px-3 py-2 text-sm font-medium rounded-lg transition-all ${
                          hasActiveFilters
                            ? 'bg-red-100 text-red-700 hover:bg-red-200 border border-red-300'
                            : 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-300'
                        }`}
                      >
                        Limpar Filtros
                      </button>
                    </div>
                  </div>

                  {hasActiveFilters && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-blue-800 font-medium mb-2">Filtros aplicados:</p>
                      <div className="flex flex-wrap gap-2">
                        {searchTerm && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                            Busca: "{searchTerm}"
                            <button onClick={() => setSearchTerm('')} className="ml-1 hover:text-blue-600">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                        {filters.marca && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-purple-100 text-purple-800">
                            Marca: {filters.marca}
                            <button onClick={() => setFilters(prev => ({ ...prev, marca: '' }))} className="ml-1 hover:text-purple-600">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                        {filters.hasImages && (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs bg-orange-100 text-orange-800">
                            {filters.hasImages === 'com' ? 'Com imagens' : 'Sem imagens'}
                            <button onClick={() => setFilters(prev => ({ ...prev, hasImages: '' }))} className="ml-1 hover:text-orange-600">
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Ações em Massa */}
              {selectedProducts.length > 0 && (
                <div className="bg-blue-50 border-b border-blue-200 px-6 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-blue-800">
                      {selectedProducts.length} produto(s) selecionado(s)
                    </span>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setSelectedProducts([])}
                        className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Limpar seleção
                      </button>
                      {currentUser.role === 'admin' && (
                        <button
                          onClick={handleBulkDelete}
                          className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center space-x-2"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Excluir Selecionados</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Visualização Tabela */}
              {viewMode === 'table' && (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 sticky top-0 z-10">
                      <tr>
                        {currentUser.role === 'admin' && (
                          <th className="px-6 py-3 text-left">
                            <button
                              onClick={toggleSelectAll}
                              className="text-gray-600 hover:text-gray-900"
                            >
                              {selectedProducts.length === filteredProducts.length ? (
                                <CheckSquare className="w-5 h-5" />
                              ) : (
                                <Square className="w-5 h-5" />
                              )}
                            </button>
                          </th>
                        )}
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                          Imagem
                        </th>
                        <th 
                          className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                          onClick={() => handleSort('codigo')}
                        >
                          <div className="flex items-center space-x-1">
                            <span>Código</span>
                            {sortConfig.key === 'codigo' && (
                              sortConfig.direction === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </th>
                        <th 
                          className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                          onClick={() => handleSort('nome')}
                        >
                          <div className="flex items-center space-x-1">
                            <span>Nome do Produto</span>
                            {sortConfig.key === 'nome' && (
                              sortConfig.direction === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </th>
                        <th 
                          className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider cursor-pointer hover:bg-gray-100 transition-colors"
                          onClick={() => handleSort('marca')}
                        >
                          <div className="flex items-center space-x-1">
                            <span>Marca</span>
                            {sortConfig.key === 'marca' && (
                              sortConfig.direction === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />
                            )}
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                          Descrição
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                      {filteredProducts.map((product, index) => (
                        <tr 
                          key={product.id} 
                          className={`hover:bg-blue-50 transition-colors duration-200 ${
                            index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                          }`}
                        >
                          {currentUser.role === 'admin' && (
                            <td className="px-6 py-4 whitespace-nowrap">
                              <button
                                onClick={() => toggleSelectProduct(product.id)}
                                className="text-gray-600 hover:text-blue-600"
                              >
                                {selectedProducts.includes(product.id) ? (
                                  <CheckSquare className="w-5 h-5 text-blue-600" />
                                ) : (
                                  <Square className="w-5 h-5" />
                                )}
                              </button>
                            </td>
                          )}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex-shrink-0 h-20 w-20">
                              {product.fotos && product.fotos.length > 0 ? (
                                <div className="relative group">
                                  <img
                                    src={product.fotos[0].url}
                                    alt={product.nome}
                                    className="h-20 w-20 rounded-xl object-contain cursor-pointer border-2 border-gray-200 group-hover:border-blue-400 transition-all duration-200 shadow-sm bg-white group-hover:scale-105"
                                    onClick={() => viewProduct(product)}
                                  />
                                  {product.fotos.length > 1 && (
                                    <div className="absolute -top-2 -right-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white text-xs rounded-full h-6 w-6 flex items-center justify-center font-bold shadow-lg">
                                      {product.fotos.length}
                                    </div>
                                  )}
                                  <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 rounded-xl transition-all duration-200 flex items-center justify-center">
                                    <Eye className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                                  </div>
                                </div>
                              ) : (
                                <div className="h-20 w-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-xl flex items-center justify-center border-2 border-gray-200 cursor-pointer hover:border-blue-300 transition-all duration-200"
                                     onClick={() => viewProduct(product)}>
                                  <Package className="h-10 w-10 text-gray-400" />
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex px-3 py-1.5 text-sm font-medium rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                              {product.codigo}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div 
                              className="text-sm font-bold text-gray-900 cursor-pointer hover:text-blue-600 hover:underline transition-colors duration-200" 
                              onClick={() => viewProduct(product)}
                            >
                              {product.nome}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm text-gray-700 font-semibold">{product.marca}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-600 max-w-xs truncate">
                              {product.descricao || (
                                <span className="italic text-gray-400">Sem descrição</span>
                              )}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex space-x-2">
                              <button
                                onClick={() => viewProduct(product)}
                                className="p-2 text-blue-600 hover:text-blue-800 hover:bg-blue-100 rounded-lg transition-all duration-200 transform hover:scale-110"
                                title="Visualizar"
                              >
                                <Eye className="h-5 w-5" />
                              </button>
                              {currentUser.role === 'admin' && (
                                <>
                                  <button
                                    onClick={() => handleEdit(product)}
                                    className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-100 rounded-lg transition-all duration-200 transform hover:scale-110"
                                    title="Editar"
                                  >
                                    <Edit3 className="h-5 w-5" />
                                  </button>
                                  <button
                                    onClick={() => handleDelete(product.id)}
                                    className="p-2 text-red-600 hover:text-red-800 hover:bg-red-100 rounded-lg transition-all duration-200 transform hover:scale-110"
                                    title="Excluir"
                                  >
                                    <Trash2 className="h-5 w-5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Visualização Grid */}
              {viewMode === 'grid' && (
                <div className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredProducts.map((product) => (
                      <div 
                        key={product.id}
                        className="bg-white border-2 border-gray-200 rounded-xl hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 overflow-hidden group"
                      >
                        {/* Imagem do Card */}
                        <div className="relative h-48 bg-gradient-to-br from-gray-50 to-gray-100">
                          {product.fotos && product.fotos.length > 0 ? (
                            <>
                              <img
                                src={product.fotos[0].url}
                                alt={product.nome}
                                className="w-full h-full object-contain p-4 cursor-pointer group-hover:scale-110 transition-transform duration-300"
                                onClick={() => viewProduct(product)}
                              />
                              {product.fotos.length > 1 && (
                                <div className="absolute top-3 right-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white text-xs rounded-full h-7 w-7 flex items-center justify-center font-bold shadow-lg">
                                  {product.fotos.length}
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Package className="w-16 h-16 text-gray-300" />
                            </div>
                          )}
                          
                          {/* Checkbox Seleção */}
                          {currentUser.role === 'admin' && (
                            <div className="absolute top-3 left-3">
                              <button
                                onClick={() => toggleSelectProduct(product.id)}
                                className="bg-white rounded-lg p-1.5 shadow-md hover:shadow-lg transition-all"
                              >
                                {selectedProducts.includes(product.id) ? (
                                  <CheckSquare className="w-5 h-5 text-blue-600" />
                                ) : (
                                  <Square className="w-5 h-5 text-gray-400" />
                                )}
                              </button>
                            </div>
                          )}

                          {/* Overlay com ações rápidas */}
                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center opacity-0 group-hover:opacity-100">
                            <button
                              onClick={() => viewProduct(product)}
                              className="bg-white text-blue-600 px-4 py-2 rounded-lg font-semibold flex items-center space-x-2 transform scale-90 group-hover:scale-100 transition-transform"
                            >
                              <Eye className="w-4 h-4" />
                              <span>Ver Detalhes</span>
                            </button>
                          </div>
                        </div>

                        {/* Conteúdo do Card */}
                        <div className="p-4">
                          <span className="inline-flex px-2 py-1 text-xs font-medium rounded-md bg-blue-50 text-blue-700 border border-blue-200 mb-2">
                            {product.codigo}
                          </span>
                          
                          <h3 
                            className="text-base font-bold text-gray-900 mb-1 cursor-pointer hover:text-blue-600 transition-colors line-clamp-2"
                            onClick={() => viewProduct(product)}
                          >
                            {product.nome}
                          </h3>
                          
                          <p className="text-sm text-gray-600 font-medium mb-3">{product.marca}</p>
                          
                          {product.descricao && (
                            <p className="text-xs text-gray-500 line-clamp-2 mb-3">
                              {product.descricao}
                            </p>
                          )}

                          {/* Ações do Card */}
                          {currentUser.role === 'admin' && (
                            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                              <button
                                onClick={() => handleEdit(product)}
                                className="flex items-center space-x-1 text-indigo-600 hover:text-indigo-800 text-sm font-medium"
                              >
                                <Edit3 className="w-4 h-4" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDelete(product.id)}
                                className="flex items-center space-x-1 text-red-600 hover:text-red-800 text-sm font-medium"
                              >
                                <Trash2 className="w-4 h-4" />
                                <span>Excluir</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!isLoading && (products.length === 0 || (products.length > 0 && filteredProducts.length === 0)) && (
            <div className="bg-white rounded-xl shadow-xl p-12 text-center">
              <div className="max-w-md mx-auto">
                <div className="bg-gradient-to-br from-blue-100 to-indigo-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package className="w-10 h-10 text-blue-600" />
                </div>
                
                <h3 className="text-xl font-bold text-gray-800 mb-3">
                  {products.length === 0 
                    ? 'Bem-vindo ao sistema!' 
                    : hasActiveFilters 
                    ? 'Nenhum produto encontrado'
                    : 'Nenhum produto encontrado'
                  }
                </h3>
                
                <p className="text-gray-600 mb-4 leading-relaxed">
                  {products.length === 0 
                    ? 'Você ainda não cadastrou nenhum produto. Comece agora mesmo adicionando seus primeiros equipamentos hospitalares.'
                    : hasActiveFilters
                    ? 'Não encontramos produtos que correspondam aos filtros aplicados. Tente ajustar os critérios de busca.'
                    : `Não encontramos produtos com "${searchTerm}". Tente buscar com outros termos ou cadastre um novo produto.`
                  }
                </p>
                
                {products.length === 0 ? (
                  <div className="space-y-3">
                    <button
                      onClick={goToNewProduct}
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-3 rounded-xl inline-flex items-center space-x-3 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 font-semibold"
                    >
                      <Plus className="w-5 h-5" />
                      <span>Cadastrar Primeiro Produto</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      onClick={clearAllFilters}
                      className="bg-gray-100 hover:bg-gray-200 text-gray-700 px-6 py-3 rounded-xl transition-all duration-200 font-semibold"
                    >
                      {hasActiveFilters ? 'Limpar Filtros' : 'Limpar busca'}
                    </button>
                    <button
                      onClick={goToNewProduct}
                      className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-6 py-3 rounded-xl inline-flex items-center justify-center space-x-2 transition-all duration-200 shadow-lg hover:shadow-xl transform hover:-translate-y-1 font-semibold"
                    >
                      <Plus className="w-5 h-5" />
                      <span>Cadastrar Produto</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Menu do Usuário - RESPONSIVO MELHORADO */}
        {showUserMenu && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowUserMenu(false)}
            />

            <div
              className="fixed top-16 sm:top-20 right-2 sm:right-4 w-[calc(100vw-1rem)] max-w-sm sm:w-80 bg-white rounded-xl shadow-2xl z-50 border border-gray-200 overflow-hidden"
              style={{
                animation: 'fadeIn 0.2s ease-out'
              }}
            >
              <div className="px-3 sm:px-4 py-3 sm:py-4 bg-gradient-to-r from-blue-50 to-purple-50 border-b border-gray-200">
                <div className="flex items-center space-x-2 sm:space-x-3">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shadow-md flex-shrink-0 ${
                    currentUser.role === 'admin' ? 'bg-blue-100 border-2 border-blue-200' : 'bg-green-100 border-2 border-green-200'
                  }`}>
                    {currentUser.role === 'admin' ? (
                      <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600" />
                    ) : (
                      <Users className="w-5 h-5 sm:w-6 sm:h-6 text-green-600" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm sm:text-base font-bold text-gray-900 truncate">{currentUser.name}</p>
                    <p className="text-xs sm:text-sm text-gray-600 truncate">@{currentUser.username}</p>
                    <span className={`inline-flex items-center px-2 py-0.5 sm:py-1 rounded-full text-xs font-medium mt-1 ${
                      currentUser.role === 'admin'
                        ? 'bg-blue-100 text-blue-800 border border-blue-200'
                        : 'bg-green-100 text-green-800 border border-green-200'
                    }`}>
                      {currentUser.role === 'admin' ? 'Administrador' : 'Usuário'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-3 sm:px-4 py-2 sm:py-3 border-b border-gray-200 bg-gray-50">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Conexão</p>
                    <div className="flex items-center space-x-2">
                      <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                        dbConnectionStatus === 'connected' ? 'bg-green-500' : 'bg-red-500'
                      }`}></div>
                      <p className="text-xs sm:text-sm text-gray-700 font-medium">
                        {dbConnectionStatus === 'connected' ? 'Supabase Online' : 'Supabase Offline'}
                      </p>
                    </div>
                    {connectionLatency && (
                      <p className="text-xs text-gray-500 mt-1">
                        Latência: {connectionLatency}ms
                      </p>
                    )}
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Sessão</p>
                    <p className="text-xs text-gray-600 break-words">
                      {new Date(currentUser.loginTime).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-2 sm:p-3">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-semibold text-red-600 hover:bg-red-50 hover:text-red-700 rounded-lg transition-all duration-200 border border-red-200 hover:border-red-300"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair do Sistema</span>
                </button>
              </div>
            </div>
          </>
        )}

        {/* Painel de Status Detalhado do Supabase */}
        {showDetailedStatus && (
          <SupabaseStatusPanel 
            databaseService={databaseService}
            onClose={() => setShowDetailedStatus(false)}
          />
        )}

        <style jsx>{`
          @keyframes fadeIn {
            from {
              opacity: 0;
              transform: translateY(-10px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }

          .line-clamp-2 {
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
            overflow: hidden;
          }
        `}</style>
      </div>
    );
  }

  return null;
};

export default ProductManager;