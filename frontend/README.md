# LaunchDock Frontend

A comprehensive CI/CD platform frontend built with Next.js 14+ that provides a modern, feature-rich interface for deployment management.

## 🚀 Features

### ✅ **Complete Implementation**

- **🔐 Authentication**: NextAuth.js with GitHub OAuth integration
- **📊 Dashboard**: Modern, responsive dashboard with dark/light themes
- **📁 Project Management**: Create, import, manage, and delete projects
- **🔗 GitHub Integration**: Browse and import repositories directly from GitHub
- **🚀 Deployment System**: Real-time deployment monitoring and logging
- **⚙️ Environment Variables**: Secure environment variable management
- **📈 Analytics**: Comprehensive deployment analytics with charts and metrics
- **⚡ Real-time Updates**: Socket.IO integration for live logs and updates

### 🎨 **Modern UI/UX**

- **Responsive Design**: Works perfectly on desktop, tablet, and mobile
- **Dark/Light Mode**: Automatic theme detection with manual toggle
- **Glassmorphism Effects**: Modern glass-like UI elements
- **Smooth Animations**: Framer Motion powered transitions
- **Loading States**: Comprehensive loading and skeleton screens
- **Error Handling**: Graceful error boundaries and user feedback

### 🛠 **Technical Stack**

- **Framework**: Next.js 14+ with App Router
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS with custom design system
- **UI Components**: Shadcn/ui with Radix UI primitives
- **State Management**: Zustand + React Query (TanStack Query)
- **Authentication**: NextAuth.js
- **Real-time**: Socket.IO client
- **Forms**: React Hook Form + Zod validation
- **Charts**: Recharts
- **Icons**: Lucide React

## 🏗 **Architecture**

### **Pages Structure**
```
app/
├── (auth)/
│   ├── signin/          # GitHub OAuth sign-in
│   └── error/           # Authentication error handling
├── (dashboard)/
│   ├── layout.tsx       # Protected dashboard layout
│   ├── dashboard/       # Dashboard home with overview
│   ├── projects/        # Project management
│   │   ├── page.tsx     # Projects list
│   │   ├── new/         # Create new project
│   │   ├── import/      # Import from GitHub
│   │   └── [id]/        # Project details
│   ├── deployments/     # Deployment management
│   │   ├── page.tsx     # Deployments list
│   │   └── [id]/        # Deployment logs & details
│   ├── analytics/       # Analytics dashboard
│   └── settings/        # User settings
└── api/
    ├── auth/[...nextauth]/ # NextAuth configuration
    └── github/repos/       # GitHub API integration
```

### **State Management**
- **Project Store**: Zustand store for project CRUD operations
- **Log Store**: Real-time log management with filtering
- **React Query**: Server state caching and synchronization
- **Session Management**: NextAuth.js for authentication state

### **Real-time Features**
- **Socket.IO Integration**: Live deployment logs
- **Auto-scroll Logs**: Smart log viewer with pause/resume
- **Live Status Updates**: Real-time deployment status changes
- **Connection Indicators**: Visual feedback for live connections

## 🎯 **Key Features Breakdown**

### **1. Project Management**
- Create projects from scratch or import from GitHub
- Comprehensive project details with deployment history
- Environment variables management with security
- Project deletion with confirmation dialogs

### **2. GitHub Integration**
- OAuth-secured repository access
- Repository browser with search and filtering
- One-click import with pre-filled project data
- Branch selection and repository metadata

### **3. Deployment Dashboard**
- Visual deployment status with color-coded indicators
- Comprehensive deployment history
- Build time tracking and performance metrics
- Retry failed deployments functionality

### **4. Real-time Logging**
- Live streaming deployment logs via Socket.IO
- Log filtering by level (info, warn, error)
- Search functionality across all logs
- Download logs as text files
- Auto-scroll with manual pause/resume

### **5. Analytics & Monitoring**
- Deployment success rate tracking
- Build time trend analysis
- Performance metrics with historical data
- AI-powered insights and recommendations
- Interactive charts and visualizations

### **6. User Experience**
- Intuitive navigation with breadcrumbs
- Keyboard shortcuts support
- Toast notifications for user feedback
- Loading states for all async operations
- Error boundaries with graceful fallbacks

## 🔧 **Configuration**

### **Environment Variables**
Create a `.env.local` file:
```env
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-super-secret-key
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret
NEXT_PUBLIC_API_URL=http://localhost:9000
NEXT_PUBLIC_SOCKET_URL=http://localhost:9002
```

## 🚀 **Getting Started**

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment Variables**
   - Copy `.env.example` to `.env.local`
   - Set up GitHub OAuth app
   - Configure API endpoints

3. **Run Development Server**
   ```bash
   npm run dev
   ```

4. **Open Browser**
   - Visit `http://localhost:3000`
   - Sign in with GitHub
   - Start managing your deployments!

## 🔗 **API Integration**

The frontend integrates with the backend API server:
- **Projects API**: CRUD operations for projects
- **Deployments API**: Trigger and monitor deployments
- **Logs API**: Fetch historical deployment logs
- **GitHub API**: Repository browsing and metadata
- **Socket.IO**: Real-time log streaming

## 🎨 **Design System**

- **Colors**: HSL-based color system with CSS variables
- **Typography**: Inter font with careful hierarchy
- **Spacing**: Consistent 4px grid system
- **Components**: Atomic design pattern
- **Animations**: Subtle, performance-optimized transitions
- **Accessibility**: ARIA labels and keyboard navigation

## 📱 **Responsive Design**

- **Mobile First**: Optimized for mobile devices
- **Tablet Support**: Adaptive layout for tablets
- **Desktop**: Full-featured desktop experience
- **Touch Friendly**: Large tap targets and gestures

## 🔒 **Security**

- **Authentication**: Secure OAuth implementation
- **API Security**: Request validation and error handling
- **XSS Protection**: Input sanitization
- **CSRF Protection**: Built-in Next.js protections
- **Environment Variables**: Secure secret management

## 🧪 **Testing Ready**

The codebase is structured for easy testing:
- **Component Tests**: Isolated UI component testing
- **Integration Tests**: User flow testing
- **API Tests**: Mock API responses
- **E2E Tests**: Full application workflow testing

---

**Built with ❤️ using Next.js 14+, TypeScript, and modern web technologies.**