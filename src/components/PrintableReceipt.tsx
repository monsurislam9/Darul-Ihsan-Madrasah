import React, { useEffect } from 'react';
import { FeeTransaction, SchoolSettings } from '../types';
import {
  toBanglaNumber,
  formatCurrency,
  formatBanglaDate,
  formatMonthYearLabel,
  numberToBanglaWords,
} from '../utils/formatters';
import { Printer, X, CheckCircle2 } from 'lucide-react';
import { InstitutionLogo } from './InstitutionLogo';

interface PrintableReceiptProps {
  transaction: FeeTransaction;
  settings: SchoolSettings;
  onClose: () => void;
}

export const PrintableReceipt: React.FC<PrintableReceiptProps> = ({
  transaction,
  settings,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const currentClass = settings.classes.find((c) => c.id === transaction.classId)?.name || transaction.classId;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-xs flex flex-col items-center justify-start p-2 sm:p-4 md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden my-auto print:shadow-none print:m-0 print:p-0 print:max-w-none print:w-full border border-slate-200">
        {/* Sticky Top Header Controls - Always Visible */}
        <div className="sticky top-0 z-30 bg-slate-900 text-white px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 border-b border-slate-800 shadow-md print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />
            <span className="font-bold text-xs sm:text-sm truncate">
              মানিসিপ্ট / ফি আদায় রশিদ
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition shadow-xs"
              title="রশিদ প্রিন্ট করুন"
            >
              <Printer className="w-4 h-4" />
              <span className="hidden min-[380px]:inline">প্রিন্ট</span>
            </button>
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition shadow-xs"
              title="রশিদ বন্ধ করুন (Close)"
              aria-label="রশিদ বন্ধ করুন"
            >
              <X className="w-4 h-4 stroke-[2.5]" />
              <span>বন্ধ করুন</span>
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div id="printable-receipt-area" className="p-4 sm:p-8 md:p-10 bg-white text-slate-800 font-['Hind_Siliguri',sans-serif]">
          <div className="text-center mb-2">
            <span className="text-emerald-800 text-sm tracking-wide font-serif">
              بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
            </span>
          </div>

          <div className="border-b-2 border-emerald-800 pb-4 mb-4">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 text-center">
              <InstitutionLogo
                src={settings.logoUrl}
                alt={settings.name}
                size="lg"
                className="border border-emerald-200 shadow-xs"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-emerald-900 tracking-tight">
                  {settings.name}
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 font-medium mt-0.5">
                  {settings.tagline}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  ঠিকানা: {settings.address} | মোবাইল: {settings.phone}
                </p>
              </div>
            </div>
            <div className="text-center mt-2.5">
              <span className="inline-block bg-emerald-800 text-white px-4 py-0.5 rounded text-xs font-bold tracking-wider">
                মানিসিপ্ট / ফি আদায়ের মূল রশিদ
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs sm:text-sm mb-4 bg-emerald-50/50 p-3.5 rounded-xl border border-emerald-100">
            <div>
              <p className="text-slate-500">
                রশিদ নং: <span className="font-bold text-slate-800 font-mono">{transaction.receiptNo}</span>
              </p>
              <p className="text-slate-500 mt-1">
                শিক্ষার্থীর নাম: <span className="font-bold text-slate-900">{transaction.studentName}</span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">
                তারিখ: <span className="font-semibold text-slate-800">{formatBanglaDate(transaction.paymentDate)}</span>
              </p>
              <p className="text-slate-500 mt-1">
                শ্রেণি: <span className="font-bold text-emerald-800">{currentClass}</span> | রোল: <span className="font-bold">{toBanglaNumber(transaction.roll)}</span>
              </p>
              <p className="text-slate-500 mt-1">
                মাসের নাম: <span className="font-bold text-slate-800">{formatMonthYearLabel(transaction.feeMonthYear)}</span>
              </p>
            </div>
          </div>

          <table className="w-full text-xs sm:text-sm border-collapse mb-4 border border-slate-300">
            <thead>
              <tr className="bg-emerald-800 text-white">
                <th className="py-2 px-3 text-left border border-emerald-700">ক্রমিক</th>
                <th className="py-2 px-3 text-left border border-emerald-700">ফি ও খরচের বিবরণ</th>
                <th className="py-2 px-3 text-right border border-emerald-700">নির্ধারিত টাকা</th>
                <th className="py-2 px-3 text-right border border-emerald-700">পরিশোধ</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="py-2.5 px-3 border border-slate-200 text-center font-bold">১</td>
                <td className="py-2.5 px-3 border border-slate-200 font-medium">
                  {transaction.feeTypeName} ({formatMonthYearLabel(transaction.feeMonthYear)})
                  {transaction.notes && (
                    <span className="block text-[11px] text-slate-500 mt-0.5">মন্তব্য: {transaction.notes}</span>
                  )}
                </td>
                <td className="py-2.5 px-3 border border-slate-200 text-right font-semibold">
                  {formatCurrency(transaction.amountDue)}
                </td>
                <td className="py-2.5 px-3 border border-slate-200 text-right font-bold text-emerald-700">
                  {formatCurrency(transaction.amountPaid)}
                </td>
              </tr>
            </tbody>
            <tfoot>
              {transaction.discount > 0 && (
                <tr className="bg-slate-50">
                  <td colSpan={3} className="py-1.5 px-3 text-right font-semibold text-slate-600 border border-slate-200">
                    বিশেষ ছাড় / মওকুফ:
                  </td>
                  <td className="py-1.5 px-3 text-right font-semibold text-amber-600 border border-slate-200">
                    - {formatCurrency(transaction.discount)}
                  </td>
                </tr>
              )}
              <tr className="bg-emerald-50/70 font-bold">
                <td colSpan={3} className="py-2 px-3 text-right text-emerald-950 border border-slate-200">
                  সর্বমোট আদায়কৃত টাকা:
                </td>
                <td className="py-2 px-3 text-right text-emerald-800 text-base border border-slate-200">
                  {formatCurrency(transaction.amountPaid)}
                </td>
              </tr>
              {transaction.balanceRemaining > 0 && (
                <tr className="bg-rose-50 text-rose-700 font-semibold">
                  <td colSpan={3} className="py-1.5 px-3 text-right border border-slate-200">
                    অবশিষ্ট বকেয়া (Due):
                  </td>
                  <td className="py-1.5 px-3 text-right border border-slate-200">
                    {formatCurrency(transaction.balanceRemaining)}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>

          <div className="bg-slate-100 p-3 rounded-lg text-xs sm:text-sm mb-6 border border-slate-200">
            <span className="font-bold text-slate-700">কথায়: </span>
            <span className="font-semibold text-slate-900">{numberToBanglaWords(transaction.amountPaid)}</span>
            <span className="ml-3 text-slate-500">| পরিশোধ মাধ্যম: <strong>{transaction.paymentMethod === 'cash' ? 'নগদ ক্যাশ' : transaction.paymentMethod.toUpperCase()}</strong></span>
          </div>

          <div className="pt-10 flex justify-between items-end text-xs sm:text-sm">
            <div className="text-center w-40">
              <div className="border-t border-slate-400 pt-1.5 font-medium text-slate-700">
                অভিভাবকের স্বাক্ষর
              </div>
            </div>
            <div className="text-center w-48">
              <div className="border-t border-slate-400 pt-1.5 font-bold text-slate-800">
                {transaction.collectorName || 'আদায়কারীর স্বাক্ষর'}
              </div>
              <span className="text-[10px] text-slate-400">হিসাব শাখা, {settings.name}</span>
            </div>
          </div>

          <div className="mt-8 text-center text-[10px] text-slate-400 border-t border-slate-200 pt-2">
            কম্পিউটারাইজড রসিদ | দারুল ইহসান মাদরাসা ও কিন্ডারগার্টেন শিক্ষা ও হিসাব ব্যবস্থাপনা সফটওয়্যার
          </div>
        </div>

        {/* Bottom Action Footer - Hidden on Print */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between sm:justify-end gap-3 print:hidden">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition shadow-xs"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন</span>
          </button>
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition shadow-xs"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>বন্ধ করুন (Close)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
