import React from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { BlogProvider } from "./context/BlogContext";
import { AppShell } from "./components/layout/AppShell";
import { SearchModal } from "./components/modals/SearchModal";
import { GitPublishModal } from "./components/modals/GitPublishModal";
import { PasswordLoginModal } from "./components/modals/PasswordLoginModal";
import { HomePage } from "./pages/HomePage";
import { SectionPage } from "./pages/SectionPage";
import { PostPage } from "./pages/PostPage";
import { WorksPage } from "./pages/WorksPage";
import { WorkDetailPage } from "./pages/WorkDetailPage";
import { WorkEditorPage } from "./pages/WorkEditorPage";
import { LinksPage } from "./pages/LinksPage";
import { SectionManagerPage } from "./pages/SectionManagerPage";
import { EditorPage } from "./pages/EditorPage";

export const App: React.FC = () => {
  return (
    <HashRouter>
      <BlogProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/works" element={<WorksPage />} />
            <Route path="/works/:workId" element={<WorkDetailPage />} />
            <Route path="/links" element={<LinksPage />} />
            <Route path="/s/:slug" element={<SectionPage />} />
            <Route path="/p/:postId" element={<PostPage />} />
            <Route path="/admin/sections" element={<SectionManagerPage />} />
            <Route path="/admin/editor" element={<EditorPage />} />
            <Route path="/admin/editor/:postId" element={<EditorPage />} />
            <Route path="/admin/works/editor" element={<WorkEditorPage />} />
            <Route path="/admin/works/editor/:workId" element={<WorkEditorPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppShell>
        <SearchModal />
        <GitPublishModal />
        <PasswordLoginModal />
      </BlogProvider>
    </HashRouter>
  );
};

export default App;
