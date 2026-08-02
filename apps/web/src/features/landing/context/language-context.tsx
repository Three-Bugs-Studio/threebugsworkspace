'use client';

import React, { createContext, useContext, useState } from 'react';
import { LanguageChangingLoader } from '../components/language-loader';

export type Language = 'en' | 'vi';

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  changeLanguage: (nextLang: Language) => void;
  isChanging: boolean;
  t: (key: string) => string;
}

const DICTIONARY: Record<Language, Record<string, string>> = {
  en: {
    'nav.capabilities': 'Capabilities',
    'nav.architecture': 'Core Architecture',
    'nav.pricing': 'Pricing',
    'nav.faq': 'FAQ',
    'nav.login': 'Log In',
    'nav.launch': 'Launch Workspace',
    'hero.badge': 'ENTERPRISE WORKSPACE PLATFORM 2.0',
    'hero.title': 'Engineered for High-Velocity Software Teams',
    'hero.subtitle': 'Multi-tenant workspaces, real-time Kanban collaboration, DAG task dependencies, and Cloudflare R2 object storage with automated malware protection.',
    'hero.cta': 'Get Started Free',
    'hero.secondary': 'Explore Core Architecture',
    'arch.title': 'Core System Architecture',
    'arch.subtitle': 'Production-ready infrastructure decoupled across high-availability microservices.',
    'arch.resolution': 'Multi-Tenant Isolation Engine',
    'arch.resolution_desc': 'Subdomain and custom domain tenant resolution middleware with strict database schema isolation.',
    'arch.decoupled': 'Decoupled Event-Driven Bus',
    'arch.decoupled_desc': 'Asynchronous pub/sub event emitters for real-time WebSocket broadcasting and malware scanning pipelines.',
    'arch.domain': 'Custom Domain Edge Routing',
    'arch.domain_desc': 'Instant DNS verification and SSL termination for organization custom domains.',
    'arch.http': 'HttpOnly Cookie Security',
    'arch.http_desc': 'Zero localStorage token vulnerability with HttpOnly, SameSite strict cookie auth tokens.',
    'arch.invite': 'Member Invitations Service',
    'arch.invite_desc': 'Cryptographically signed invitation tokens with role scoping and automatic expiration.',
    'arch.rbac': 'Role-Based Access Control',
    'arch.rbac_desc': 'Granular permissions engine for Owner, Admin, Member, and Client access policies.',
    'footer.tagline': 'High-performance workspace infrastructure for modern engineering teams.',
    'footer.privacy': 'Privacy Policy',
    'footer.terms': 'Terms of Service',
    'footer.status': 'All Systems Operational',
  },
  vi: {
    'nav.capabilities': 'Tính năng',
    'nav.architecture': 'Kiến trúc Cốt lõi',
    'nav.pricing': 'Bảng giá',
    'nav.faq': 'Hỏi đáp',
    'nav.login': 'Đăng nhập',
    'nav.launch': 'Vào Workspace',
    'hero.badge': 'NỀN TẢNG WORKSPACE DOANH NGHIỆP 2.0',
    'hero.title': 'Tối ưu hóa cho Đội ngũ Kỹ thuật Tốc độ cao',
    'hero.subtitle': 'Quản lý đa doanh nghiệp, Kanban thời gian thực, đồ thị phụ thuộc nhiệm vụ DAG và lưu trữ Cloudflare R2 quét mã độc tự động.',
    'hero.cta': 'Bắt đầu Miễn phí',
    'hero.secondary': 'Khám phá Kiến trúc',
    'arch.title': 'Kiến trúc Hệ thống Cốt lõi',
    'arch.subtitle': 'Hạ tầng microservice decoupled độ sẵn sàng cao, sẵn sàng cho môi trường production.',
    'arch.resolution': 'Động cơ Phân lập Đa doanh nghiệp',
    'arch.resolution_desc': 'Middleware xử lý tên miền tùy chỉnh và subdomain phân lập dữ liệu tuyệt đối.',
    'arch.decoupled': 'Event Bus Decoupled',
    'arch.decoupled_desc': 'Hệ thống sự kiện bất đồng bộ phát sóng WebSocket và kích hoạt luồng quét virus.',
    'arch.domain': 'Định tuyến Domain Tùy chỉnh',
    'arch.domain_desc': 'Xác thực DNS tự động và cấp chứng chỉ SSL cho domain riêng của từng tổ chức.',
    'arch.http': 'Bảo mật HttpOnly Cookie',
    'arch.http_desc': 'Loại bỏ hoàn toàn rủi ro localStorage bằng JWT HttpOnly Cookie SameSite Strict.',
    'arch.invite': 'Dịch vụ Mời Thành viên',
    'arch.invite_desc': 'Token mời mã hóa kèm phân quyền chi tiết và thời hạn tự động hết hiệu lực.',
    'arch.rbac': 'Phân quyền Vai trò RBAC',
    'arch.rbac_desc': 'Động cơ kiểm soát truy cập phân tầng cho Owner, Admin, Member và Client.',
    'footer.tagline': 'Hạ tầng workspace hiệu năng cao dành cho đội ngũ phần mềm hiện đại.',
    'footer.privacy': 'Chính sách Bật mật',
    'footer.terms': 'Điều khoản Sử dụng',
    'footer.status': 'Tất cả Hệ thống Hoạt động',
  },
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState<Language>('en');
  const [isChanging, setIsChanging] = useState(false);
  const [pendingLang, setPendingLang] = useState<Language>('vi');

  const changeLanguage = (nextLang: Language) => {
    if (nextLang === lang || isChanging) return;
    setPendingLang(nextLang);
    setIsChanging(true);

    setTimeout(() => {
      setLang(nextLang);
    }, 850);

    setTimeout(() => {
      setIsChanging(false);
    }, 1700);
  };

  const t = (key: string): string => {
    return DICTIONARY[lang][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, changeLanguage, isChanging, t }}>
      {children}
      {isChanging && <LanguageChangingLoader targetLang={pendingLang} />}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
