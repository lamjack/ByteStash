import React, { useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Snippet } from "../../../../types/snippets";
import { useAuth } from "../../../../hooks/useAuth";
import { useToast } from "../../../../hooks/useToast";
import {
  useSnippetsInfiniteQuery,
  useDeleteSnippet,
  useRestoreSnippet,
  SnippetsQueryKey,
} from "../../../../hooks/useSnippetsQuery";
import SnippetList from "../../list/SnippetList";
import ActiveCategoryFilterBar from "../../../categories/ActiveCategoryFilterBar";
import { PageContainer } from "../../../common/layout/PageContainer";

interface RecycleSnippetContentAreaProps {
  includeCodeInSearch: boolean;
  viewMode: "grid" | "list";
  compactView: boolean;
  showCodePreview: boolean;
  previewLines: number;
  showCategories: boolean;
  showLineNumbers: boolean;
  isAuthenticated: boolean;
  onCategoryClick: (category: string) => void;
  onSnippetsChange?: (snippets: Snippet[]) => void;
}

const RecycleSnippetContentArea: React.FC<RecycleSnippetContentAreaProps> = ({
  includeCodeInSearch,
  viewMode,
  compactView,
  showCodePreview,
  previewLines,
  showCategories,
  showLineNumbers,
  isAuthenticated,
  onCategoryClick,
  onSnippetsChange,
}) => {
  const { t: translate } = useTranslation('components/snippets/view/recycle');
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const observerTarget = useRef<HTMLDivElement>(null);

  const queryFilters: SnippetsQueryKey = useMemo(() => ({
    search: searchParams.get("search") || undefined,
    searchCode: includeCodeInSearch,
    language: searchParams.get("language") || undefined,
    category: searchParams.get("categories") || undefined,
    favorites: false,
    recycled: true,
    sort: searchParams.get("sort") || "newest",
    viewType: "recycle",
  }), [searchParams, includeCodeInSearch]);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    error,
  } = useSnippetsInfiniteQuery(queryFilters);

  const deleteSnippetMutation = useDeleteSnippet();
  const restoreSnippetMutation = useRestoreSnippet();

  const snippets = useMemo(() => {
    return data?.pages.flatMap(page => page.data) ?? [];
  }, [data]);

  const sessionExpiredHandler = useCallback(() => {
    logout();
    addToast(translate('recycleSnippetContentArea.error.sessionExpired'), "error");
  }, []);

  // Notify parent when snippets change (for bulk delete)
  useEffect(() => {
    if (onSnippetsChange) {
      onSnippetsChange(snippets);
    }
  }, [snippets, onSnippetsChange]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  useEffect(() => {
    if (isError && error) {
      const err = error as any;
      if (err.status === 401 || err.status === 403) {
        sessionExpiredHandler();
      } else {
        addToast(translate('recycleSnippetContentArea.error.loadSnippets'), "error");
      }
    }
  }, [isError, error, logout, addToast]);

  const permanentDeleteSnippet = useCallback(async (id: string) => {
    try {
      await deleteSnippetMutation.mutateAsync(id);
      addToast(translate('recycleSnippetContentArea.success.deleteSnippet'), "success");
    } catch (error: any) {
      console.error("Failed to delete snippet:", error);
      if (error.status === 401 || error.status === 403) {
        sessionExpiredHandler();
      } else {
        addToast(translate('recycleSnippetContentArea.error.deleteSnippet'), "error");
      }
    }
  }, [deleteSnippetMutation, addToast, logout]);

  const restoreSnippet = useCallback(async (id: string) => {
    try {
      await restoreSnippetMutation.mutateAsync(id);
      addToast(translate('recycleSnippetContentArea.success.restoreSnippet'), "success");
      navigate("/");
    } catch (error: any) {
      console.error("Failed to restore snippet:", error);
      if (error.status === 401 || error.status === 403) {
        sessionExpiredHandler();
      } else {
        addToast(translate('recycleSnippetContentArea.error.restoreSnippet'), "error");
      }
    }
  }, [restoreSnippetMutation, addToast, logout, navigate]);

  if (isLoading) {
    return (
      <PageContainer>
        <div className="flex flex-col items-center justify-center min-h-screen bg-light-bg dark:bg-dark-bg text-light-text dark:text-dark-text">
          <div className="relative">
            <h1 className="mb-4 text-4xl font-bold">ByteStash</h1>
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 text-light-text-secondary dark:text-dark-text-secondary animate-spin" />
              <span className="text-light-text-secondary dark:text-dark-text-secondary">
                {translate('recycleSnippetContentArea.loadingSnippets')}
              </span>
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  const filters = {
    categories: searchParams.get("categories")?.split(",").filter(Boolean) || [],
  };

  return (
    <>
      <ActiveCategoryFilterBar
        label={translate('recycleSnippetContentArea.filter.byCategories')}
        categories={filters.categories}
        onCategoryClick={onCategoryClick}
      />

      <SnippetList
        snippets={snippets}
        viewMode={viewMode}
        onDelete={permanentDeleteSnippet}
        onRestore={restoreSnippet}
        onEdit={() => {}}
        onCategoryClick={onCategoryClick}
        onShare={() => {}}
        onDuplicate={() => {}}
        compactView={compactView}
        showCodePreview={showCodePreview}
        previewLines={previewLines}
        showCategories={showCategories}
        showLineNumbers={showLineNumbers}
        isPublicView={false}
        isRecycleView={true}
        isAuthenticated={isAuthenticated}
      />

      {hasNextPage && (
        <div ref={observerTarget} className="h-20 flex items-center justify-center">
          {isFetchingNextPage && <Loader2 className="animate-spin" />}
        </div>
      )}
    </>
  );
};

export default RecycleSnippetContentArea;
