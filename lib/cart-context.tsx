'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/lib/auth-context';
import { authFetch } from '@/lib/auth-fetch';
import { toast } from 'sonner';

export interface CartItemSummary {
  id: string;
  product_id?: string;
  quantity: number;
  product?: any;
}

interface CartContextType {
  cartCount: number;
  cartItems: CartItemSummary[];
  cartLoading: boolean;
  refreshCart: () => Promise<CartItemSummary[]>;
  addToCart: (productId: string, quantity: number) => Promise<boolean>;
  isAddingProduct: (productId: string) => boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function cartCacheKey(userId: string) {
  return `tradigoo_cart_snapshot_${userId}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cartItems, setCartItems] = useState<CartItemSummary[]>([]);
  const [cartLoading, setCartLoading] = useState(false);
  const [addingIds, setAddingIds] = useState<Set<string>>(new Set());
  const inFlightRef = useRef<Set<string>>(new Set());

  const cartCount = cartItems.filter((item) => Boolean(item?.product)).length;

  const persistSnapshot = useCallback((userId: string, items: CartItemSummary[]) => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(cartCacheKey(userId), JSON.stringify(items));
    } catch {}
  }, []);

  const readSnapshot = useCallback((userId: string): CartItemSummary[] => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(cartCacheKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((it) => Boolean(it?.product)) : [];
    } catch {
      return [];
    }
  }, []);

  const userId = user?.id;

  const refreshCart = useCallback(async (): Promise<CartItemSummary[]> => {
    if (!userId) {
      setCartItems([]);
      return [];
    }
    setCartLoading(true);
    try {
      const res = await authFetch('/api/cart', { cache: 'no-store' });
      if (!res.ok) {
        return [];
      }
      const data = await res.json();
      const validItems = Array.isArray(data) ? data.filter((it: any) => Boolean(it?.product)) : [];
      setCartItems(validItems);
      persistSnapshot(userId, validItems);
      return validItems;
    } catch (error) {
      console.error('Error fetching cart:', error);
      return [];
    } finally {
      setCartLoading(false);
    }
  }, [userId, persistSnapshot]);

  const addToCart = useCallback(
    async (productId: string, quantity: number): Promise<boolean> => {
      if (!user) {
        toast.error('Please sign in to add items to your cart.');
        return false;
      }
      if (user.role === 'wholesaler') {
        toast.info('Switch to a Retailer account to place wholesale purchases.');
        return false;
      }
      if (!productId || !Number.isFinite(quantity) || quantity <= 0) {
        toast.error('Please select a valid quantity.');
        return false;
      }
      // Deduplicate rapid double-clicks on the same product
      if (inFlightRef.current.has(productId)) {
        return false;
      }

      inFlightRef.current.add(productId);
      setAddingIds(new Set(inFlightRef.current));

      try {
        const res = await authFetch('/api/cart', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product_id: productId, quantity: Math.floor(quantity) }),
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload?.success) {
          throw new Error(payload?.error || 'Could not add item to cart.');
        }

        // Only after backend confirms persistence do we sync and show success toast
        await refreshCart();
        toast.success('Added to cart');
        return true;
      } catch (error: any) {
        toast.error(error?.message || 'Failed to add item to cart.');
        return false;
      } finally {
        inFlightRef.current.delete(productId);
        setAddingIds(new Set(inFlightRef.current));
      }
    },
    [user, refreshCart]
  );

  const isAddingProduct = useCallback(
    (productId: string) => addingIds.has(productId),
    [addingIds]
  );

  // Instant snapshot hydration scoped to user ID, followed by authoritative server sync
  useEffect(() => {
    if (!user?.id) {
      setCartItems([]);
      return;
    }
    const cached = readSnapshot(user.id);
    if (cached.length > 0) {
      setCartItems(cached);
    }
    refreshCart();
  }, [user?.id, readSnapshot, refreshCart]);

  return (
    <CartContext.Provider
      value={{ cartCount, cartItems, cartLoading, refreshCart, addToCart, isAddingProduct }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
