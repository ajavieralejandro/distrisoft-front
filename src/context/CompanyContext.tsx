import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { services } from '@/services';
import type { CompanySettings } from '@/types';

const COMPANY_STORAGE_KEY = 'distrisoft_company_settings_v1';

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  tradeName: 'Distrisoft Mayorista',
  businessName: '',
  tagline:
    'Distribución mayorista para almacenes, kioscos y autoservicios. Catálogo en tiempo real y logística integrada.',
  taxId: '',
  taxCondition: '',
  grossIncomeTax: '',
  activityStartDate: '',
  address: '',
  city: '',
  phone: '',
  email: '',
  businessHours: '',
  receiptTitle: 'REMITO / ORDEN DE PEDIDO',
  receiptFooterNote: 'Documento no válido como factura',
  bankName: '',
  bankAccountHolder: '',
  bankCbuCvu: '',
  bankAlias: '',
  updatedAt: null,
};

function readCachedCompany(): CompanySettings {
  try {
    const raw = localStorage.getItem(COMPANY_STORAGE_KEY);
    if (!raw) return DEFAULT_COMPANY_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CompanySettings>;
    return {
      ...DEFAULT_COMPANY_SETTINGS,
      ...parsed,
      tradeName: parsed.tradeName?.trim() || DEFAULT_COMPANY_SETTINGS.tradeName,
      receiptTitle:
        parsed.receiptTitle?.trim() || DEFAULT_COMPANY_SETTINGS.receiptTitle,
    };
  } catch {
    return DEFAULT_COMPANY_SETTINGS;
  }
}

function writeCachedCompany(settings: CompanySettings) {
  try {
    localStorage.setItem(COMPANY_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

type CompanyContextValue = {
  company: CompanySettings;
  loading: boolean;
  setCompany: (next: CompanySettings) => void;
  refreshCompany: () => Promise<CompanySettings>;
};

const CompanyContext = createContext<CompanyContextValue>({
  company: DEFAULT_COMPANY_SETTINGS,
  loading: false,
  setCompany: () => {},
  refreshCompany: async () => DEFAULT_COMPANY_SETTINGS,
});

export const CompanyProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [company, setCompanyState] = useState<CompanySettings>(readCachedCompany);
  const [loading, setLoading] = useState(true);

  const setCompany = useCallback((next: CompanySettings) => {
    const normalized: CompanySettings = {
      ...DEFAULT_COMPANY_SETTINGS,
      ...next,
      tradeName: next.tradeName?.trim() || DEFAULT_COMPANY_SETTINGS.tradeName,
      receiptTitle:
        next.receiptTitle?.trim() || DEFAULT_COMPANY_SETTINGS.receiptTitle,
    };
    setCompanyState(normalized);
    writeCachedCompany(normalized);
  }, []);

  const refreshCompany = useCallback(async (): Promise<CompanySettings> => {
    try {
      const data = await services.getCompanySettings();
      setCompany(data);
      return data;
    } catch {
      return readCachedCompany();
    } finally {
      setLoading(false);
    }
  }, [setCompany]);

  useEffect(() => {
    void refreshCompany();
  }, [refreshCompany]);

  useEffect(() => {
    const titleName = company.tradeName.trim() || 'Distrisoft';
    document.title = `${titleName} | Plataforma Mayorista y Gestión Comercial`;
  }, [company.tradeName]);

  const value = useMemo(
    () => ({ company, loading, setCompany, refreshCompany }),
    [company, loading, setCompany, refreshCompany],
  );

  return (
    <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>
  );
};

export function useCompany(): CompanyContextValue {
  return useContext(CompanyContext);
}
