import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Save, Loader2 } from 'lucide-react';
import { useToast } from "@/components/ui/use-toast";

// --- INÍCIO DA LÓGICA MOVIDA DO SCHEDULETAB ---

// Modelo base da agenda de integração
const integrationTemplate = {
  Monday: { 'Manhã': [], 'Tarde': [] },
  Tuesday: { 'Manhã': [], 'Tarde': [] },
  Wednesday: { 
    'Manhã': [
      { id: 'template-1', treinamento: 'PACOTE DE REMUNERAÇÃO, NORMAS, ASSINATURA DE CONTRATO E BENEFÍCIOS', tipo: 'Institucional', responsavel: 'Gente e Gestão / DP', duracao: 160, funcao: ['Todos'], horario: { inicio: '07:00', fim: '09:40' } },
      { id: 'template-2', treinamento: '5S', tipo: 'Segurança', responsavel: 'Auditores', duracao: 40, funcao: ['Todos'], horario: { inicio: '09:40', fim: '10:20' } },
      { id: 'template-3', treinamento: 'REUNIÃO MATINAL', tipo: 'Operacional', responsavel: 'Logística', duracao: 40, funcao: ['Todos'], horario: { inicio: '10:20', fim: '11:00' } }
    ], 
    'Tarde': [
      { id: 'template-4', treinamento: 'NORMAS DE SEGURANÇA', tipo: 'Segurança', responsavel: 'Everton', duracao: 60, funcao: ['Todos'], horario: { inicio: '13:00', fim: '14:00' } },
      { id: 'template-5', treinamento: 'RETIRADA DE EPI E UNIFORMES', tipo: 'Segurança', responsavel: 'Everton', duracao: 180, funcao: ['Todos'], horario: { inicio: '14:00', fim: '17:00' } },
      { id: 'template-6', treinamento: 'BOAS VINDAS A GERÊNCIA', tipo: 'Institucional', responsavel: 'Gerentes', duracao: 180, funcao: ['Todos'], horario: { inicio: '14:00', fim: '17:00' } }
    ] 
  },
  Thursday: { 
    'Manhã': [
      { id: 'template-7', treinamento: 'TEEM ROOM', tipo: 'Operacional', responsavel: 'Carlos', duracao: 30, funcao: ['Todos'], horario: { inicio: '07:00', fim: '07:30' } },
      { id: 'template-8', treinamento: 'FLUXO INTERNO REVENDA / OCP/PTL', tipo: 'Operacional', responsavel: 'Luiz', duracao: 60, funcao: ['Todos'], horario: { inicio: '08:00', fim: '09:00' } },
      { id: 'template-9', treinamento: 'PRESTAÇÃO DE CONTA FISICAS E FINANCEIRA', tipo: 'Financeiro', responsavel: 'José', duracao: 120, funcao: ['Todos'], horario: { inicio: '09:00', fim: '11:00' } }
    ], 
    'Tarde': [] 
  },
  Friday: { 'Manhã': [], 'Tarde': [] }
};

// Slots vazios onde os novos treinamentos serão inseridos
const availableSlots = [
  { day: 'Thursday', period: 'Tarde' },
  { day: 'Friday', period: 'Manhã' },
  { day: 'Friday', period: 'Tarde' },
  { day: 'Monday', period: 'Manhã' },
  { day: 'Monday', period: 'Tarde' },
  { day: 'Tuesday', period: 'Manhã' },
  { day: 'Tuesday', period: 'Tarde' },
];

// --- FIM DA LÓGICA MOVIDA DO SCHEDULETAB ---

const formatDuration = (totalMinutes) => {
  if (!totalMinutes) return '0m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
};

const IntegrationsTab = () => {
  const [allTrainings, setAllTrainings] = useState([]);
  const [uniqueFuncoes, setUniqueFuncoes] = useState([]);
  const [selectedFuncoes, setSelectedFuncoes] = useState(new Set());
  const [isSaving, setIsSaving] = useState(false); // Estado de "salvando"
  const { toast } = useToast();

  useEffect(() => {
    const fetchTrainings = async () => {
      const { data, error } = await supabase.from('trainings').select('*');
      if (error) {
        console.error('Error fetching trainings:', error);
      } else {
        setAllTrainings(data);
        const funcoes = new Set(data.map(t => t.funcao).filter(Boolean));
        setUniqueFuncoes(Array.from(funcoes).sort());
      }
    };
    fetchTrainings();
  }, []);

  const handleFuncaoChange = (funcao, isChecked) => {
    setSelectedFuncoes(prev => {
      const newSet = new Set(prev);
      if (isChecked) {
        newSet.add(funcao);
      } else {
        newSet.delete(funcao);
      }
      return newSet;
    });
  };

  const derivedTrainingList = React.useMemo(() => {
    if (selectedFuncoes.size === 0) return [];

    const trainingMap = new Map();
    allTrainings.forEach(item => {
      if (selectedFuncoes.has(item.funcao)) {
        const key = item.treinamento; 
        if (trainingMap.has(key)) {
          const existing = trainingMap.get(key);
          if (!existing.funcao.includes(item.funcao)) {
            existing.funcao.push(item.funcao);
          }
        } else {
          trainingMap.set(key, { ...item, funcao: [item.funcao] });
        }
      }
    });
    return Array.from(trainingMap.values());
  }, [selectedFuncoes, allTrainings]);

  const groupedTrainings = React.useMemo(() => {
    return derivedTrainingList.reduce((acc, training) => {
      const responsible = training.responsavel || 'Sem Responsável';
      if (!acc[responsible]) {
        acc[responsible] = [];
      }
      acc[responsible].push(training);
      return acc;
    }, {});
  }, [derivedTrainingList]);


  // CORREÇÃO: Esta função agora gera e salva a agenda completa
  const handleSaveToSchedule = async () => {
    setIsSaving(true);
    
    const groups = groupedTrainings;
    const groupKeys = Object.keys(groups).sort(); // Nomes dos responsáveis

    if (groupKeys.length === 0) {
      toast({ title: "Nada a salvar", description: "Selecione ao menos uma função.", variant: "destructive" });
      setIsSaving(false);
      return;
    }

    // 1. Cria uma cópia nova do modelo
    const newSchedule = JSON.parse(JSON.stringify(integrationTemplate));

    // 2. Distribui os grupos de treinamento nos slots vagos
    groupKeys.forEach((responsible, index) => {
      // Pega o próximo slot vago (e repete se houver mais grupos do que slots)
      const slot = availableSlots[index % availableSlots.length];
      
      const trainingsForSlot = groups[responsible].map(t => ({
        ...t,
        horario: { inicio: '', fim: '' } // Adiciona objeto de horário
      }));
      
      // Adiciona os treinamentos daquele responsável no slot (dia/período)
      newSchedule[slot.day][slot.period].push(...trainingsForSlot);
    });

    // 3. Salva a nova agenda completa no Supabase
    const { error } = await supabase
      .from('schedules')
      .update({ schedule_data: newSchedule, updated_at: new Date() })
      .eq('id', 1);

    setIsSaving(false);

    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({
        title: "Agenda Gerada e Salva!",
        description: "A nova agenda está disponível na aba 'Agenda Gerada'.",
      });
      // Não precisamos mais salvar no localStorage
      // localStorage.setItem('trainingsForSchedule', JSON.stringify(derivedTrainingList));
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {/* Coluna 1: Funções */}
      <div className="md:col-span-1 p-4 bg-white rounded-lg border">
        <h3 className="font-semibold mb-3 text-gray-800">Funções Selecionadas</h3>
        <div className="h-[400px] overflow-y-auto">
          <div className="space-y-2">
            {uniqueFuncoes.map(funcao => (
              <div key={funcao} className="flex items-center space-x-2">
                <Checkbox
                  id={funcao}
                  onCheckedChange={(isChecked) => handleFuncaoChange(funcao, isChecked)}
                  checked={selectedFuncoes.has(funcao)}
                />
                <label htmlFor={funcao} className="text-sm font-medium">
                  {funcao}
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Coluna 2: Treinamentos Agregados (Organizados) */}
      <div className="md:col-span-2 p-4 bg-gray-50 rounded-lg border">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold text-gray-800">Treinamentos Necessários (Agregados)</h3>
          
          {/* CORREÇÃO: Botão agora mostra "Salvando..." */}
          <Button onClick={handleSaveToSchedule} disabled={derivedTrainingList.length === 0 || isSaving}>
            {isSaving ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Save className="w-4 h-4 mr-2" />
            )}
            {isSaving ? 'Gerando e Salvando...' : 'Gerar e Salvar na Agenda'}
          </Button>
        </div>

        <div className="h-[400px] overflow-y-auto">
          <div className="space-y-4">
            {Object.keys(groupedTrainings).sort().map(responsible => (
              <div key={responsible} className="p-4 border rounded-lg bg-white shadow-sm">
                <h4 className="text-md font-semibold mb-3 text-gray-700">{responsible}</h4>
                <div className="space-y-3">
                  {groupedTrainings[responsible].map(training => (
                    <div key={training.id} className="p-3 bg-gray-50 rounded-md border">
                      <div className="flex justify-between items-start">
                        <span className="font-semibold text-sm text-gray-900">{training.treinamento}</span>
                        <span className="text-xs font-mono bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full">
                          {formatDuration(training.duracao)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        <span className="font-medium">Tipo:</span> {training.tipo}
                      </p>
                      <p className="text-xs text-gray-500 mt-2">
                        <span className="font-medium">Funções:</span> {Array.isArray(training.funcao) ? training.funcao.join(', ') : training.funcao}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            
            {derivedTrainingList.length === 0 && (
              <p className="text-sm text-gray-500 text-center py-10">
                Selecione as funções ao lado para ver os treinamentos necessários.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default IntegrationsTab;