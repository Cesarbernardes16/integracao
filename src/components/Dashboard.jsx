import React from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from '@/components/ui/button';
import IntegrationsTab from './IntegrationsTab';
import ScheduleTab from './ScheduleTab';
import { TrainingsTab } from './TrainingsTab';
import { LogOut, UserCircle } from 'lucide-react';

// Agora `session` e `handleLogout` serão recebidos corretamente do App.jsx
const Dashboard = ({ session, handleLogout }) => {
  // Esta linha agora funcionará corretamente
  const userRole = session?.user_role;

  return (
    <div className="container mx-auto p-4 md:p-6 lg:p-8">
      <header className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-2">
            <UserCircle className="w-6 h-6 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">
                {userRole === 'admin' ? 'Administrador' : 'Usuário'}
            </span>
        </div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-800 text-center absolute left-1/2 -translate-x-1/2">
          Sistema de Gestão de Integração
        </h1>
        {/* Esta linha agora funcionará corretamente */}
        <Button onClick={handleLogout} variant="ghost" size="sm">
          <LogOut className="w-4 h-4 mr-2" />
          Sair
        </Button>
      </header>

      <Tabs defaultValue="schedule" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="schedule">Agenda Gerada</TabsTrigger>
          <TabsTrigger value="trainings">Gestão de Treinamentos</TabsTrigger>
          <TabsTrigger value="integrations">Integrações da Semana</TabsTrigger>
        </TabsList>
        <TabsContent value="schedule" className="mt-4">
          <ScheduleTab userRole={userRole} />
        </TabsContent>
        <TabsContent value="trainings" className="mt-4">
          {/* CORREÇÃO APLICADA AQUI:
           Passando a prop `session` que a TrainingsTab espera, 
           contendo o user_role que já pegamos acima.
          */}
          <TrainingsTab session={{ user_role: userRole }} />
        </TabsContent>
        <TabsContent value="integrations" className="mt-4">
          {/* Este componente não usa userRole, mas é bom manter o padrão */}
          <IntegrationsTab userRole={userRole} />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Dashboard;