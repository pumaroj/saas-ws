"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebar } from "../context/SidebarContext";
import { getUnreadConversationCount } from "@/lib/notifications/queries";
import {
  AiIcon,
  ChatIcon,
  ChevronDownIcon,
  DocsIcon,
  FolderIcon,
  GridIcon,
  GroupIcon,
  HorizontaLDots,
  MailIcon,
  PieChartIcon,
  PlugInIcon,
  TaskIcon,
  UserCircleIcon,
} from "../icons/index";
import SidebarWidget from "./SidebarWidget";
import { BrandLogo } from "@/components/common/BrandLogo";
import { BrandWordmark } from "@/components/common/BrandWordmark";

type NavItem = {
  name: string;
  icon: React.ReactNode;
  path?: string;
  badgeKey?: "unread";
  subItems?: { name: string; path: string }[];
};

type NavSection = {
  id: "work" | "whatsapp" | "ai" | "account";
  title: string;
  items: NavItem[];
};

/** Inspired by Chatwoot/LiveConnect — work first, setup second (docs/research/14_NAV_UX_COMPETITORS.md) */
const navSections: NavSection[] = [
  {
    id: "work",
    title: "Trabajo",
    items: [
      {
        icon: <ChatIcon />,
        name: "Conversaciones",
        path: "/conversations",
        badgeKey: "unread",
      },
      { icon: <GroupIcon />, name: "Contactos", path: "/contacts" },
      { icon: <PieChartIcon />, name: "Estadísticas", path: "/analytics" },
      { icon: <GridIcon />, name: "Dashboard", path: "/" },
    ],
  },
  {
    id: "whatsapp",
    title: "WhatsApp",
    items: [
      { icon: <PlugInIcon />, name: "Canales", path: "/channels" },
      { icon: <DocsIcon />, name: "Plantillas", path: "/templates" },
      { icon: <MailIcon />, name: "Campañas", path: "/campaigns" },
    ],
  },
  {
    id: "ai",
    title: "IA",
    items: [
      { icon: <AiIcon />, name: "Asistentes", path: "/assistants" },
      { icon: <FolderIcon />, name: "Conocimiento", path: "/knowledge" },
      { icon: <TaskIcon />, name: "Automatizaciones", path: "/automations" },
    ],
  },
  {
    id: "account",
    title: "Cuenta",
    items: [
      {
        icon: <UserCircleIcon />,
        name: "Configuración",
        subItems: [
          { name: "Organización", path: "/settings/organization" },
          { name: "Miembros", path: "/settings/members" },
          { name: "Equipos", path: "/settings/teams" },
          { name: "SLA", path: "/settings/sla" },
          { name: "Webhooks", path: "/settings/webhooks" },
          { name: "API Keys", path: "/settings/api-keys" },
          { name: "Perfil", path: "/settings/profile" },
        ],
      },
    ],
  },
];

const AppSidebar: React.FC = () => {
  const { isExpanded, isMobileOpen, isHovered, setIsHovered } = useSidebar();
  const pathname = usePathname();

  const [openSubmenu, setOpenSubmenu] = useState<{
    sectionId: NavSection["id"];
    index: number;
  } | null>(null);
  const [subMenuHeight, setSubMenuHeight] = useState<Record<string, number>>(
    {},
  );
  const subMenuRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [unreadTotal, setUnreadTotal] = useState(0);

  const showLabels = isExpanded || isHovered || isMobileOpen;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const n = await getUnreadConversationCount();
        if (!cancelled) setUnreadTotal(n);
      } catch {
        // ignore
      }
    };
    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [pathname]);

  const isActive = useCallback(
    (path: string) => {
      if (path === "/") return pathname === "/";
      return pathname === path || pathname.startsWith(`${path}/`);
    },
    [pathname],
  );

  const submenuKey = (sectionId: string, index: number) =>
    `${sectionId}-${index}`;

  const handleSubmenuToggle = (
    sectionId: NavSection["id"],
    index: number,
  ) => {
    setOpenSubmenu((prev) => {
      if (prev?.sectionId === sectionId && prev.index === index) return null;
      return { sectionId, index };
    });
  };

  useEffect(() => {
    let matched: { sectionId: NavSection["id"]; index: number } | null = null;
    for (const section of navSections) {
      section.items.forEach((nav, index) => {
        nav.subItems?.forEach((subItem) => {
          if (isActive(subItem.path)) {
            matched = { sectionId: section.id, index };
          }
        });
      });
    }
    setOpenSubmenu(matched);
  }, [pathname, isActive]);

  useEffect(() => {
    if (!openSubmenu) return;
    const key = submenuKey(openSubmenu.sectionId, openSubmenu.index);
    const el = subMenuRefs.current[key];
    if (el) {
      setSubMenuHeight((prev) => ({ ...prev, [key]: el.scrollHeight || 0 }));
    }
  }, [openSubmenu]);

  const renderMenuItems = (section: NavSection) => (
    <ul className="flex flex-col gap-1">
      {section.items.map((nav, index) => {
        const key = submenuKey(section.id, index);
        const isOpen =
          openSubmenu?.sectionId === section.id &&
          openSubmenu?.index === index;

        return (
          <li key={nav.name}>
            {nav.subItems ? (
              <button
                type="button"
                onClick={() => handleSubmenuToggle(section.id, index)}
                className={`menu-item group cursor-pointer ${
                  isOpen ? "menu-item-active" : "menu-item-inactive"
                } ${!showLabels ? "lg:justify-center" : "lg:justify-start"}`}
              >
                <span
                  className={
                    isOpen ? "menu-item-icon-active" : "menu-item-icon-inactive"
                  }
                >
                  {nav.icon}
                </span>
                {showLabels && (
                  <span className="menu-item-text">{nav.name}</span>
                )}
                {showLabels && (
                  <span
                    className={`ml-auto inline-flex h-5 w-5 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-brand-500" : ""
                    }`}
                  >
                    <ChevronDownIcon />
                  </span>
                )}
              </button>
            ) : (
              nav.path && (
                <Link
                  href={nav.path}
                  className={`menu-item group relative ${
                    isActive(nav.path)
                      ? "menu-item-active"
                      : "menu-item-inactive"
                  }`}
                >
                  <span
                    className={
                      isActive(nav.path)
                        ? "menu-item-icon-active"
                        : "menu-item-icon-inactive"
                    }
                  >
                    {nav.icon}
                  </span>
                  {showLabels && (
                    <span className="menu-item-text flex-1">{nav.name}</span>
                  )}
                  {showLabels &&
                  nav.badgeKey === "unread" &&
                  unreadTotal > 0 ? (
                    <span className="bg-brand-500 ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-semibold text-white">
                      {unreadTotal > 99 ? "99+" : unreadTotal}
                    </span>
                  ) : null}
                  {!showLabels &&
                  nav.badgeKey === "unread" &&
                  unreadTotal > 0 ? (
                    <span className="bg-brand-500 absolute top-1.5 right-1.5 h-2 w-2 rounded-full" />
                  ) : null}
                </Link>
              )
            )}

            {nav.subItems && showLabels && (
              <div
                ref={(el) => {
                  subMenuRefs.current[key] = el;
                }}
                className="overflow-hidden transition-all duration-300"
                style={{
                  height: isOpen ? `${subMenuHeight[key] ?? 0}px` : "0px",
                }}
              >
                <ul className="mt-2 ml-9 space-y-1">
                  {nav.subItems.map((subItem) => (
                    <li key={subItem.name}>
                      <Link
                        href={subItem.path}
                        className={`menu-dropdown-item ${
                          isActive(subItem.path)
                            ? "menu-dropdown-item-active"
                            : "menu-dropdown-item-inactive"
                        }`}
                      >
                        {subItem.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <aside
      className={`fixed top-0 left-0 z-50 flex h-full flex-col border-r border-gray-200 bg-white px-3 text-gray-900 transition-all duration-300 ease-in-out xl:mt-0 dark:border-gray-800 dark:bg-gray-900 ${
        isExpanded || isMobileOpen
          ? "w-[210px]"
          : isHovered
            ? "w-[210px]"
            : "w-[72px]"
      } ${isMobileOpen ? "translate-x-0" : "-translate-x-full"} xl:translate-x-0`}
      onMouseEnter={() => !isExpanded && setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        className={`flex py-8 ${
          !showLabels ? "xl:justify-center" : "justify-start"
        }`}
      >
        <Link href="/conversations" className="flex items-center gap-2">
          <BrandLogo size={showLabels ? 36 : 32} priority />
          {showLabels ? (
            <BrandWordmark
              className="text-lg text-gray-900 dark:text-white"
              flowClassName="text-brand-500"
            />
          ) : null}
        </Link>
      </div>

      <div className="no-scrollbar flex flex-col overflow-y-auto duration-300 ease-linear">
        <nav className="mb-6">
          <div className="flex flex-col gap-6">
            {navSections.map((section) => (
              <div key={section.id}>
                <h2
                  className={`mb-3 flex text-xs font-medium tracking-wide text-gray-400 uppercase ${
                    !showLabels ? "xl:justify-center" : "justify-start"
                  }`}
                >
                  {showLabels ? section.title : <HorizontaLDots />}
                </h2>
                {renderMenuItems(section)}
              </div>
            ))}
          </div>
        </nav>
        {showLabels ? <SidebarWidget /> : null}
      </div>
    </aside>
  );
};

export default AppSidebar;
