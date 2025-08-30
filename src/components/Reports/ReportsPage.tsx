import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  Calendar, 
  Filter, 
  TrendingUp, 
  DollarSign, 
  Package, 
  Globe,
  BarChart3,
  PieChart,
  Activity,
  Clock
} from 'lucide-react';
import { CSVDataService } from '../../services/csvDataService';
import { Product, Recommendation } from '../../types';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface ReportData {
  totalProducts: number;
  tariffedProducts: number;
  totalCostImpact: number;
  averageTariffRate: number;
  topAffectedCategories: Array<{
    category: string;
    count: number;
    totalImpact: number;
  }>;
  countryBreakdown: Array<{
    country: string;
    productCount: number;
    avgTariffRate: number;
    totalImpact: number;
  }>;
  monthlyTrends: Array<{
    month: string;
    newTariffs: number;
    totalImpact: number;
  }>;
}

const ReportsPage: React.FC = () => {
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedReportType, setSelectedReportType] = useState('summary');
  const [dateRange, setDateRange] = useState('last-month');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    loadReportData();
  }, [dateRange, selectedCategory]);

  const loadReportData = async () => {
    setLoading(true);
    try {
      const productsData = await CSVDataService.loadProducts();
      setProducts(productsData);

      // Generate report analytics
      const tariffedProducts = productsData.filter(p => p.is_tariffed);
      const filteredProducts = selectedCategory === 'all' 
        ? tariffedProducts 
        : tariffedProducts.filter(p => p.category === selectedCategory);

      const totalCostImpact = filteredProducts.reduce((sum, p) => 
        sum + ((p.pred_price_after || p.base_price) - p.base_price), 0
      );

      const averageTariffRate = filteredProducts.length > 0 
        ? filteredProducts.reduce((sum, p) => sum + (p.tariff_rate || 0), 0) / filteredProducts.length
        : 0;

      // Category breakdown
      const categoryStats = filteredProducts.reduce((acc, product) => {
        const category = product.category;
        if (!acc[category]) {
          acc[category] = { count: 0, totalImpact: 0 };
        }
        acc[category].count += 1;
        acc[category].totalImpact += (product.pred_price_after || product.base_price) - product.base_price;
        return acc;
      }, {} as Record<string, any>);

      const topAffectedCategories = Object.entries(categoryStats)
        .map(([category, stats]) => ({
          category,
          count: stats.count,
          totalImpact: stats.totalImpact
        }))
        .sort((a, b) => b.totalImpact - a.totalImpact);

      // Country breakdown
      const countryStats = filteredProducts.reduce((acc, product) => {
        const country = product.supplier_country;
        if (!acc[country]) {
          acc[country] = { productCount: 0, totalTariffRate: 0, totalImpact: 0 };
        }
        acc[country].productCount += 1;
        acc[country].totalTariffRate += product.tariff_rate || 0;
        acc[country].totalImpact += (product.pred_price_after || product.base_price) - product.base_price;
        return acc;
      }, {} as Record<string, any>);

      const countryBreakdown = Object.entries(countryStats)
        .map(([country, stats]) => ({
          country,
          productCount: stats.productCount,
          avgTariffRate: stats.totalTariffRate / stats.productCount,
          totalImpact: stats.totalImpact
        }))
        .sort((a, b) => b.totalImpact - a.totalImpact);

      // Mock monthly trends
      const monthlyTrends = [
        { month: 'Jan 2025', newTariffs: 12, totalImpact: 45000 },
        { month: 'Feb 2025', newTariffs: 8, totalImpact: 32000 },
        { month: 'Mar 2025', newTariffs: 15, totalImpact: 58000 },
        { month: 'Apr 2025', newTariffs: 6, totalImpact: 28000 },
        { month: 'May 2025', newTariffs: 10, totalImpact: 41000 },
        { month: 'Jun 2025', newTariffs: 18, totalImpact: 67000 }
      ];

      setReportData({
        totalProducts: productsData.length,
        tariffedProducts: tariffedProducts.length,
        totalCostImpact,
        averageTariffRate,
        topAffectedCategories,
        countryBreakdown,
        monthlyTrends
      });
    } catch (error) {
      console.error('Failed to load report data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportToPDF = async () => {
    const element = document.getElementById('report-content');
    if (!element) return;

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210;
      const pageHeight = 295;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`TariffWise-Report-${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Failed to export PDF:', error);
    }
  };

  const exportToCSV = () => {
    if (!products.length) return;

    const csvContent = [
      ['Product ID', 'Name', 'Category', 'Brand', 'Supplier Country', 'Base Price', 'Current Price', 'Tariff Rate', 'Cost Impact', 'Stock Level', 'Rating'].join(','),
      ...products.map(product => [
        product.product_id,
        `"${product.name}"`,
        product.category,
        product.brand,
        product.supplier_country,
        product.base_price,
        product.pred_price_after || product.base_price,
        product.tariff_rate || 0,
        ((product.pred_price_after || product.base_price) - product.base_price).toFixed(2),
        product.stock_level,
        product.rating
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TariffWise-Products-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const categories = ['all', ...new Set(products.map(p => p.category))];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6 animate-pulse">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded mb-4 w-1/3"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded mb-2 w-1/2"></div>
          <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
            Reports & Analytics
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            Comprehensive reports on tariff impacts, cost analysis, and sourcing recommendations
          </p>
        </div>
        
        <div className="mt-4 lg:mt-0 flex flex-col sm:flex-row gap-4">
          <select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            <option value="last-week">Last Week</option>
            <option value="last-month">Last Month</option>
            <option value="last-quarter">Last Quarter</option>
            <option value="last-year">Last Year</option>
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
          >
            {categories.map(category => (
              <option key={category} value={category}>
                {category === 'all' ? 'All Categories' : category}
              </option>
            ))}
          </select>

          <div className="flex space-x-2">
            <button
              onClick={exportToCSV}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </button>
            
            <button
              onClick={exportToPDF}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
            >
              <Download className="h-4 w-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Report Type Selector */}
      <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'summary', label: 'Executive Summary', icon: FileText },
            { id: 'tariff-impact', label: 'Tariff Impact Analysis', icon: TrendingUp },
            { id: 'cost-analysis', label: 'Cost Analysis', icon: DollarSign },
            { id: 'supplier-analysis', label: 'Supplier Analysis', icon: Globe },
            { id: 'category-breakdown', label: 'Category Breakdown', icon: Package }
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSelectedReportType(id)}
              className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                selectedReportType === id
                  ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Report Content */}
      <div id="report-content" className="space-y-6">
        {reportData && (
          <>
            {/* Key Metrics Summary */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Total Products
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      {reportData.totalProducts}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-100 dark:bg-blue-900">
                    <Package className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Tariffed Products
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      {reportData.tariffedProducts}
                    </p>
                    <p className="text-sm text-red-600 mt-1">
                      {((reportData.tariffedProducts / reportData.totalProducts) * 100).toFixed(1)}% of total
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-red-100 dark:bg-red-900">
                    <TrendingUp className="h-6 w-6 text-red-600 dark:text-red-400" />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Total Cost Impact
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      ${(reportData.totalCostImpact / 1000).toFixed(0)}K
                    </p>
                    <p className="text-sm text-red-600 mt-1">
                      Additional costs
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-yellow-100 dark:bg-yellow-900">
                    <DollarSign className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Avg Tariff Rate
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      {reportData.averageTariffRate.toFixed(1)}%
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Across all products
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-purple-100 dark:bg-purple-900">
                    <BarChart3 className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Report Content Based on Selected Type */}
            {selectedReportType === 'summary' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Top Affected Categories */}
                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Most Affected Categories
                  </h3>
                  <div className="space-y-4">
                    {reportData.topAffectedCategories.slice(0, 5).map((category, index) => (
                      <div key={category.category} className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white text-sm font-bold ${
                            index === 0 ? 'bg-red-500' :
                            index === 1 ? 'bg-orange-500' :
                            index === 2 ? 'bg-yellow-500' :
                            index === 3 ? 'bg-blue-500' : 'bg-gray-500'
                          }`}>
                            {index + 1}
                          </div>
                          <div>
                            <div className="font-medium text-gray-900 dark:text-white">
                              {category.category}
                            </div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {category.count} products affected
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-red-600">
                            ${category.totalImpact.toFixed(0)}
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            cost impact
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Country Impact Analysis */}
                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Country Impact Analysis
                  </h3>
                  <div className="space-y-4">
                    {reportData.countryBreakdown.slice(0, 5).map((country, index) => (
                      <div key={country.country} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <div className="w-6 h-4 bg-gray-300 dark:bg-gray-600 rounded-sm flex items-center justify-center">
                              <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                                {country.country}
                              </span>
                            </div>
                            <span className="font-medium text-gray-900 dark:text-white">
                              {country.country}
                            </span>
                          </div>
                          <div className="text-right">
                            <div className="text-sm font-bold text-gray-900 dark:text-white">
                              {country.avgTariffRate.toFixed(1)}%
                            </div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">
                              avg tariff
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600 dark:text-gray-400">
                            {country.productCount} products
                          </span>
                          <span className="font-medium text-red-600">
                            +${country.totalImpact.toFixed(0)} impact
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                          <div
                            className="bg-red-500 h-2 rounded-full"
                            style={{ width: `${(country.totalImpact / reportData.totalCostImpact) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {selectedReportType === 'tariff-impact' && (
              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                  Detailed Tariff Impact Analysis
                </h3>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Product</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Category</th>
                        <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Country</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Base Price</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Tariff Rate</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">New Price</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Impact</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products.filter(p => p.is_tariffed).slice(0, 20).map((product) => {
                        const costImpact = (product.pred_price_after || product.base_price) - product.base_price;
                        return (
                          <tr key={product.product_id} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="py-3 px-4">
                              <div>
                                <div className="font-medium text-gray-900 dark:text-white">{product.name}</div>
                                <div className="text-gray-500 dark:text-gray-400">{product.brand}</div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{product.category}</td>
                            <td className="py-3 px-4 text-gray-600 dark:text-gray-400">{product.supplier_country}</td>
                            <td className="py-3 px-4 text-right text-gray-900 dark:text-white">${product.base_price.toFixed(2)}</td>
                            <td className="py-3 px-4 text-right text-red-600">{(product.tariff_rate || 0).toFixed(1)}%</td>
                            <td className="py-3 px-4 text-right text-gray-900 dark:text-white">${(product.pred_price_after || product.base_price).toFixed(2)}</td>
                            <td className="py-3 px-4 text-right text-red-600 font-medium">+${costImpact.toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {selectedReportType === 'cost-analysis' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Cost Impact Distribution
                  </h3>
                  <div className="space-y-4">
                    {reportData.topAffectedCategories.map((category, index) => {
                      const percentage = (category.totalImpact / reportData.totalCostImpact) * 100;
                      return (
                        <div key={category.category} className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-gray-900 dark:text-white">
                              {category.category}
                            </span>
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                              ${category.totalImpact.toFixed(0)} ({percentage.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                            <div
                              className="bg-red-500 h-2 rounded-full"
                              style={{ width: `${percentage}%` }}
                            ></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Monthly Cost Trends
                  </h3>
                  <div className="space-y-3">
                    {reportData.monthlyTrends.map((month, index) => (
                      <div key={month.month} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span className="font-medium text-gray-900 dark:text-white">{month.month}</span>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-bold text-red-600">
                            +${(month.totalImpact / 1000).toFixed(0)}K
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">
                            {month.newTariffs} new tariffs
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {selectedReportType === 'supplier-analysis' && (
              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                  Supplier Risk Analysis
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {reportData.countryBreakdown.map((country) => (
                    <div key={country.country} className="p-4 border border-gray-200 dark:border-gray-600 rounded-lg">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-medium text-gray-900 dark:text-white">{country.country}</h4>
                        <Globe className="h-4 w-4 text-gray-400" />
                      </div>
                      
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Products:</span>
                          <span className="font-medium text-gray-900 dark:text-white">{country.productCount}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Avg Tariff:</span>
                          <span className="font-medium text-red-600">{country.avgTariffRate.toFixed(1)}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600 dark:text-gray-400">Total Impact:</span>
                          <span className="font-medium text-red-600">+${country.totalImpact.toFixed(0)}</span>
                        </div>
                      </div>
                      
                      <div className="mt-3">
                        <div className="text-xs text-gray-500 dark:text-gray-400 mb-1">Risk Level</div>
                        <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              country.avgTariffRate > 30 ? 'bg-red-500' :
                              country.avgTariffRate > 20 ? 'bg-orange-500' :
                              country.avgTariffRate > 10 ? 'bg-yellow-500' : 'bg-green-500'
                            }`}
                            style={{ width: `${Math.min((country.avgTariffRate / 50) * 100, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedReportType === 'category-breakdown' && (
              <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">
                  Category Performance Breakdown
                </h3>
                
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 dark:border-gray-700">
                        <th className="text-left py-3 px-4 font-medium text-gray-900 dark:text-white">Category</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Products</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Total Impact</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">Avg Impact</th>
                        <th className="text-right py-3 px-4 font-medium text-gray-900 dark:text-white">% of Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.topAffectedCategories.map((category) => {
                        const percentage = (category.totalImpact / reportData.totalCostImpact) * 100;
                        const avgImpact = category.totalImpact / category.count;
                        
                        return (
                          <tr key={category.category} className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="py-3 px-4 font-medium text-gray-900 dark:text-white">{category.category}</td>
                            <td className="py-3 px-4 text-right text-gray-600 dark:text-gray-400">{category.count}</td>
                            <td className="py-3 px-4 text-right text-red-600 font-medium">${category.totalImpact.toFixed(2)}</td>
                            <td className="py-3 px-4 text-right text-gray-900 dark:text-white">${avgImpact.toFixed(2)}</td>
                            <td className="py-3 px-4 text-right text-gray-600 dark:text-gray-400">{percentage.toFixed(1)}%</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Report Generation Info */}
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <div className="flex items-center space-x-2 text-blue-800 dark:text-blue-200">
                <Clock className="h-4 w-4" />
                <span className="text-sm font-medium">
                  Report generated on {new Date().toLocaleDateString()} at {new Date().toLocaleTimeString()}
                </span>
              </div>
              <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                Data includes {reportData.totalProducts} total products with {reportData.tariffedProducts} products affected by tariffs.
                Use the export buttons above to download this report in PDF or CSV format.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ReportsPage;