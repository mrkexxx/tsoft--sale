import React, { useState, useMemo, useRef } from 'react';
import Papa from 'papaparse';
import { PACKAGES, AGENTS, DISCOUNT_RATE } from './constants';
import type { PackageOption, Order } from './types';

// Helper to format currency to Vietnamese Dong (VND)
const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

// Helper to calculate discounted price
const getDiscountedPrice = (price: number): number => {
  return price * (1 - DISCOUNT_RATE);
}

// Helper to format timestamp to a readable date and time
const formatDateTime = (timestamp: number): string => {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(timestamp));
};

// SVG Icon Components
const CheckIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
  </svg>
);
const DownloadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
);
const UploadIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
);


const App: React.FC = () => {
  const [customerEmail, setCustomerEmail] = useState('');
  const [agentName, setAgentName] = useState<string>(AGENTS[0]);
  const [selectedPackageId, setSelectedPackageId] = useState<number>(PACKAGES[0].id);
  const [orders, setOrders] = useState<Order[]>([]);

  // State for filters
  const [filterAgent, setFilterAgent] = useState<string>('ALL');
  const [filterStartDate, setFilterStartDate] = useState<string>('');
  const [filterEndDate, setFilterEndDate] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedPackage = useMemo((): PackageOption | undefined => {
    return PACKAGES.find(p => p.id === selectedPackageId);
  }, [selectedPackageId]);

  // Memoized filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const agentMatch = filterAgent === 'ALL' || order.agentName === filterAgent;
      
      const orderDate = new Date(order.id);
      orderDate.setHours(0, 0, 0, 0); // Normalize to start of day

      const startMatch = !filterStartDate || orderDate >= new Date(filterStartDate);
      const endMatch = !filterEndDate || orderDate <= new Date(filterEndDate);

      return agentMatch && startMatch && endMatch;
    });
  }, [orders, filterAgent, filterStartDate, filterEndDate]);

  // Memoized total revenue for filtered orders
  const filteredTotalRevenue = useMemo((): number => {
    return filteredOrders.reduce((sum, order) => sum + getDiscountedPrice(order.selectedPackage.price), 0);
  }, [filteredOrders]);

  // Memoized agent sales summary (from all orders)
  const agentSalesSummary = useMemo(() => {
    const summary: { [key: string]: { totalRevenue: number, orderCount: number } } = {};
    
    AGENTS.forEach(agent => {
        summary[agent] = { totalRevenue: 0, orderCount: 0 };
    });

    orders.forEach(order => {
        const agent = order.agentName;
        const revenue = getDiscountedPrice(order.selectedPackage.price);
        summary[agent].totalRevenue += revenue;
        summary[agent].orderCount += 1;
    });

    return Object.entries(summary)
      .map(([agentName, data]) => ({ agentName, ...data }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue); // Sort by revenue descending
  }, [orders]);

  const isFormValid = customerEmail && agentName && selectedPackage;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || !selectedPackage) return;

    // Check for duplicate order
    const isDuplicate = orders.some(order => 
        order.customerEmail.toLowerCase() === customerEmail.toLowerCase() && 
        order.selectedPackage.id === selectedPackage.id
    );

    if (isDuplicate) {
        alert('Lỗi: Đơn hàng này đã tồn tại! (Cùng email và cùng gói dịch vụ)');
        return; // Stop submission
    }

    const newOrder: Order = {
      id: Date.now(),
      customerEmail,
      agentName,
      selectedPackage,
    };

    setOrders(prevOrders => [newOrder, ...prevOrders]);

    // Reset form for next entry
    setCustomerEmail('');
    setAgentName(AGENTS[0]);
    setSelectedPackageId(PACKAGES[0].id);
  };
  
  const resetFilters = () => {
    setFilterAgent('ALL');
    setFilterStartDate('');
    setFilterEndDate('');
  };

  const handleAgentFilterClick = (agent: string) => {
    setFilterAgent(agent);
    const orderListElement = document.getElementById('order-list-section');
    if (orderListElement) {
      orderListElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleExportCSV = () => {
    const csvData = filteredOrders.map((order, index) => ({
      'STT': index + 1,
      'Email Khách hàng': order.customerEmail,
      'Gói dịch vụ': order.selectedPackage.name,
      'Giá niêm yết': order.selectedPackage.price,
      'Giá sau CK': getDiscountedPrice(order.selectedPackage.price),
      'Đại lý': order.agentName,
      'Thời gian tạo': formatDateTime(order.id),
    }));

    const csv = Papa.unparse(csvData);
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `don-hang-tsoft-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleImportClick = () => {
      fileInputRef.current?.click();
  };

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;
  
      Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          transformHeader: header => header.trim(),
          complete: (results) => {
              const requiredHeaders = ['customerEmail', 'agentName', 'selectedPackageName'];
              const actualHeaders = results.meta.fields || [];
              const missingHeaders = requiredHeaders.filter(h => !actualHeaders.includes(h));
  
              if (missingHeaders.length > 0) {
                  alert(`Lỗi tệp CSV: Thiếu các cột bắt buộc: ${missingHeaders.join(', ')}.\nVui lòng đảm bảo tệp có các cột: customerEmail, agentName, selectedPackageName.`);
                  if (event.target) event.target.value = '';
                  return;
              }
  
              const newOrders: Order[] = [];
              let successCount = 0;
              let skippedCount = 0;
              const errors: string[] = [];
              
              results.data.forEach((row: any, index: number) => {
                  const customerEmail = row.customerEmail?.trim();
                  const agentName = row.agentName?.trim();
                  const selectedPackageName = row.selectedPackageName?.trim();
                  
                  if (!customerEmail || !agentName || !selectedPackageName) {
                      skippedCount++;
                      errors.push(`Dòng ${index + 2}: Thiếu dữ liệu.`);
                      return;
                  }
  
                  const foundPackage = PACKAGES.find(p => p.name === selectedPackageName);
                  const foundAgent = AGENTS.includes(agentName);
                  
                  if (foundPackage && foundAgent) {
                      const isDuplicate = orders.concat(newOrders).some(order => 
                          order.customerEmail.toLowerCase() === customerEmail.toLowerCase() && 
                          order.selectedPackage.id === foundPackage.id
                      );
                      
                      if (!isDuplicate) {
                          newOrders.push({
                              id: Date.now() + index, // More robust unique ID
                              customerEmail,
                              agentName,
                              selectedPackage: foundPackage,
                          });
                          successCount++;
                      } else {
                          skippedCount++;
                          errors.push(`Dòng ${index + 2}: Bị trùng lặp (email + gói).`);
                      }
                  } else {
                      skippedCount++;
                      const errorReason = [];
                      if (!foundAgent) errorReason.push("tên đại lý không hợp lệ");
                      if (!foundPackage) errorReason.push("tên gói không hợp lệ");
                      errors.push(`Dòng ${index + 2}: ${errorReason.join(' và ')}.`);
                  }
              });
  
              if (newOrders.length > 0) {
                  setOrders(prev => [...newOrders.reverse(), ...prev]);
              }
              
              let summaryMessage = `Hoàn tất!\n- Nhập thành công: ${successCount} đơn hàng.\n- Bỏ qua: ${skippedCount} đơn hàng.`;
              
              if (errors.length > 0) {
                  summaryMessage += `\n\nChi tiết lỗi (5 dòng đầu tiên):\n` + errors.slice(0, 5).join('\n');
              }
  
              alert(summaryMessage);
          },
          error: (error) => {
              alert(`Có lỗi xảy ra khi đọc tệp: ${error.message}`);
          }
      });

      if (event.target) {
        event.target.value = '';
      }
  };
  
  return (
    <div className="bg-gray-900 min-h-screen text-white font-sans p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="text-center mb-10">
          <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-cyan-600">
            Hệ thống Quản lý Đơn hàng Đại lý
          </h1>
          <p className="text-lg text-gray-400 mt-2">
            Nhập và theo dõi doanh thu phần mềm T-Soft Veo3.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
          {/* Left side: Form */}
          <div className="bg-gray-800 p-8 rounded-2xl shadow-lg h-fit lg:sticky top-8">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold">Thêm Đơn hàng mới</h2>
                <button 
                  onClick={handleImportClick}
                  className="flex items-center gap-2 text-sm bg-teal-600 hover:bg-teal-700 text-white font-bold py-2 px-3 rounded-lg transition-colors duration-300"
                  title="Nhập hàng loạt từ tệp CSV. Tệp cần có các cột: customerEmail, agentName, selectedPackageName"
                >
                  <UploadIcon className="w-4 h-4" />
                  Nhập từ CSV
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileImport} 
                  className="hidden"
                  accept=".csv"
                />
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="customerEmail" className="block text-sm font-medium text-gray-300 mb-1">Email Khách hàng</label>
                <input type="email" id="customerEmail" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} className="w-full bg-gray-700 border-gray-600 rounded-md py-2 px-3 focus:ring-cyan-500 focus:border-cyan-500" required />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Chọn Đại lý</label>
                <div className="flex flex-wrap gap-3">
                  {AGENTS.map((agent) => (
                    <button type="button" key={agent} onClick={() => setAgentName(agent)} className={`px-4 py-2 border-2 rounded-lg cursor-pointer transition-all duration-300 relative text-sm font-medium ${agentName === agent ? 'bg-cyan-900/50 border-cyan-500 text-white' : 'bg-gray-700 border-gray-600 hover:border-gray-500 text-gray-300'}`}>
                      {agent}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-gray-300 mb-2">Chọn gói dịch vụ (Đã CK 25%)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {PACKAGES.map((pkg) => (
                    <div key={pkg.id} onClick={() => setSelectedPackageId(pkg.id)} className={`p-4 border-2 rounded-lg cursor-pointer transition-all duration-300 relative ${selectedPackageId === pkg.id ? 'bg-cyan-900/50 border-cyan-500' : 'bg-gray-700 border-gray-600 hover:border-gray-500'}`}>
                      {selectedPackageId === pkg.id && (
                        <div className="absolute -top-3 -right-3 bg-cyan-500 rounded-full p-1">
                          <CheckIcon className="w-4 h-4 text-white" />
                        </div>
                      )}
                      <h3 className="font-bold text-md">{pkg.name}</h3>
                      <div className="mt-1">
                        <p className="text-lg font-semibold text-white">{formatCurrency(getDiscountedPrice(pkg.price))}</p>
                        <s className="text-xs text-gray-500">{formatCurrency(pkg.price)}</s>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <button 
                type="submit" 
                disabled={!isFormValid}
                className="w-full mt-4 bg-cyan-600 hover:bg-cyan-700 disabled:bg-cyan-900 disabled:cursor-not-allowed disabled:text-gray-400 text-white font-bold py-3 px-4 rounded-lg transition-colors duration-300 flex items-center justify-center"
              >
                Thêm Đơn hàng
              </button>
            </form>
          </div>
          
          {/* Right side: Agent Sales Summary Table */}
          <div className="bg-gray-800 p-8 rounded-2xl shadow-lg">
            <h2 className="text-2xl font-bold mb-6">Bảng tổng hợp doanh số</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-gray-700/50">
                  <tr>
                    <th className="p-3 text-sm font-semibold tracking-wide">Đại lý</th>
                    <th className="p-3 text-sm font-semibold tracking-wide text-center">Số đơn</th>
                    <th className="p-3 text-sm font-semibold tracking-wide text-right">Tổng doanh thu (sau CK)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                  {agentSalesSummary.map(({ agentName, orderCount, totalRevenue }) => (
                    <tr key={agentName} className="hover:bg-gray-700/50 transition-colors">
                      <td className="p-3 font-medium">{agentName}</td>
                      <td className="p-3 text-center">
                         <button 
                            onClick={() => handleAgentFilterClick(agentName)}
                            className="text-cyan-400 hover:text-cyan-300 hover:underline disabled:text-gray-500 disabled:no-underline disabled:cursor-default"
                            disabled={orderCount === 0}
                          >
                            {orderCount}
                          </button>
                      </td>
                      <td className="p-3 text-right font-semibold text-cyan-400">{formatCurrency(totalRevenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Orders List Section */}
        <div id="order-list-section" className="bg-gray-800 p-8 rounded-2xl shadow-lg">
          <div className="flex justify-between items-center mb-4 flex-wrap gap-4">
              <h2 className="text-2xl font-bold">Danh sách Đơn hàng</h2>
              <div className="text-right">
                  <div className="text-sm text-gray-400">Doanh thu (đã lọc)</div>
                  <div className="text-2xl font-bold text-cyan-400">{formatCurrency(filteredTotalRevenue)}</div>
              </div>
          </div>
          {/* Filters */}
          <div className="bg-gray-700/50 p-4 rounded-lg mb-6 items-end grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="lg:col-span-1">
              <label htmlFor="filterAgent" className="block text-sm font-medium text-gray-300 mb-1">Lọc theo đại lý</label>
              <select id="filterAgent" value={filterAgent} onChange={e => setFilterAgent(e.target.value)} className="w-full bg-gray-600 border-gray-500 rounded-md py-2 px-3 focus:ring-cyan-500 focus:border-cyan-500">
                <option value="ALL">Tất cả đại lý</option>
                {AGENTS.map(agent => <option key={agent} value={agent}>{agent}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="filterStartDate" className="block text-sm font-medium text-gray-300 mb-1">Từ ngày</label>
              <input type="date" id="filterStartDate" value={filterStartDate} onChange={e => setFilterStartDate(e.target.value)} className="w-full bg-gray-600 border-gray-500 rounded-md py-2 px-3 focus:ring-cyan-500 focus:border-cyan-500" />
            </div>
            <div>
              <label htmlFor="filterEndDate" className="block text-sm font-medium text-gray-300 mb-1">Đến ngày</label>
              <input type="date" id="filterEndDate" value={filterEndDate} onChange={e => setFilterEndDate(e.target.value)} className="w-full bg-gray-600 border-gray-500 rounded-md py-2 px-3 focus:ring-cyan-500 focus:border-cyan-500" />
            </div>
            <button onClick={resetFilters} className="bg-gray-600 hover:bg-gray-500 text-white font-bold py-2 px-3 rounded-lg transition-colors duration-300">Xoá bộ lọc</button>
            <button onClick={handleExportCSV} className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-3 rounded-lg transition-colors duration-300">
              <DownloadIcon className="w-5 h-5" />
              Xuất ra CSV
            </button>
          </div>
          <div className="overflow-y-auto max-h-[55vh]">
            <table className="w-full text-left table-auto">
                <thead className="bg-gray-700/50 sticky top-0">
                    <tr>
                        <th className="p-3 text-sm font-semibold tracking-wide w-12">STT</th>
                        <th className="p-3 text-sm font-semibold tracking-wide">Email Khách hàng</th>
                        <th className="p-3 text-sm font-semibold tracking-wide">Gói dịch vụ</th>
                        <th className="p-3 text-sm font-semibold tracking-wide text-right">Giá niêm yết</th>
                        <th className="p-3 text-sm font-semibold tracking-wide text-right">Giá sau CK</th>
                        <th className="p-3 text-sm font-semibold tracking-wide">Đại lý</th>
                        <th className="p-3 text-sm font-semibold tracking-wide">Thời gian tạo</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-700">
                    {filteredOrders.length === 0 ? (
                        <tr>
                            <td colSpan={7} className="text-gray-500 text-center py-10">
                                Không tìm thấy đơn hàng nào phù hợp.
                            </td>
                        </tr>
                    ) : (
                        filteredOrders.map((order, index) => (
                            <tr key={order.id} className="hover:bg-gray-700/50 transition-colors animate-fade-in">
                                <td className="p-3 text-sm text-gray-400 text-center">{index + 1}</td>
                                <td className="p-3 font-medium">{order.customerEmail}</td>
                                <td className="p-3 text-sm text-gray-300">{order.selectedPackage.name}</td>
                                <td className="p-3 text-sm text-gray-400 text-right">{formatCurrency(order.selectedPackage.price)}</td>
                                <td className="p-3 text-right font-semibold text-cyan-400">{formatCurrency(getDiscountedPrice(order.selectedPackage.price))}</td>
                                <td className="p-3 text-sm text-gray-300">{order.agentName}</td>
                                <td className="p-3 text-xs text-gray-500">{formatDateTime(order.id)}</td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;

// Simple fade-in animation for new orders
const style = document.createElement('style');
style.textContent = `
@keyframes fade-in {
  from { opacity: 0; transform: translateY(-10px); }
  to { opacity: 1; transform: translateY(0); }
}
.animate-fade-in {
  animation: fade-in 0.3s ease-out;
}
input[type="date"]::-webkit-calendar-picker-indicator {
    filter: invert(0.8);
}
`;
document.head.append(style);