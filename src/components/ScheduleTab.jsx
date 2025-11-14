import React, { useState, useEffect, useMemo, useRef } from 'react';
import { DndProvider, useDrag, useDrop } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { motion } from 'framer-motion';
import { supabase } from '../supabaseClient';
import { Calendar, Printer, Trash2, Eraser, Palette, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from "@/components/ui/use-toast";

// CORREÇÃO: O a agenda 'integrationTemplate' foi REMOVIDO daqui
// A lógica de geração foi movida para o IntegrationsTab.jsx


// === Funções utilitárias (sem alterações) ===
const hslToHex = (h, s, l) => {
  l /= 100;
  const a = s * Math.min(l, 1 - l) / 100;
  const f = n => {
    const k = (n + h / 30) % 12;
    const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color).toString(16).padStart(2, '0');
  };
  return `#${f(0)}$f(8)}$f(4)}`;
};
const getRandomPastelColor = () => {
  const h = Math.floor(Math.random() * 360);
  const s = Math.floor(Math.random() * 25) + 75;
  const l = Math.floor(Math.random() * 15) + 80;
  return hslToHex(h, s, l);
};
const formatDuration = (totalMinutes) => {
  if (!totalMinutes) return '0m';
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
};

const ItemType = 'TRAINING';

// === Componentes Draggable e Droppable (sem alterações) ===
const DraggableTraining = ({ training, day, period, index, onDelete, onReorder, color, userRole, onTimeChange }) => {
  const ref = useRef(null);
  const [{ isDragging }, drag] = useDrag(() => ({
    type: ItemType,
    item: { training, from: { day, period }, index },
    canDrag: userRole === 'admin',
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
  }));

  const [, drop] = useDrop(() => ({
    accept: ItemType,
    canDrop: () => userRole === 'admin',
    hover(item) {
      if (!ref.current || userRole !== 'admin') return;
      const dragIndex = item.index;
      const hoverIndex = index;
      if (dragIndex === hoverIndex && item.from.day === day && item.from.period === period) return;
      if (item.from.day !== day || item.from.period !== period) return;
      onReorder(dragIndex, hoverIndex, day, period);
      item.index = hoverIndex;
    },
  }));

  drag(drop(ref));

  const displayTime = [training.horario?.inicio, training.horario?.fim].filter(Boolean).join(' - ');

  return (
    <motion.div
      ref={ref}
      layout
      style={{ backgroundColor: color, color: '#374151' }}
      className={`relative group p-2 rounded-md shadow-sm text-xs ${isDragging ? 'opacity-50' : ''} ${userRole === 'admin' ? 'cursor-move' : 'cursor-default'}`}
    >
      {userRole === 'admin' && (
        <button onClick={() => onDelete(training.id, day, period)} className="absolute top-1 right-1 p-0.5 rounded bg-black/20 text-white opacity-0 group-hover:opacity-100 transition-opacity no-print">
          <Trash2 size={12} />
        </button>
      )}
      <div className="space-y-1">
        {userRole === 'admin' && (
          <div className="flex gap-2 mb-1.5 no-print">
            <Input type="text" placeholder="Início" value={training.horario?.inicio || ''} onChange={(e) => onTimeChange(day, period, index, 'inicio', e.target.value)} className="h-7 text-xs p-1 bg-white/70 focus:bg-white" />
            <Input type="text" placeholder="Fim" value={training.horario?.fim || ''} onChange={(e) => onTimeChange(day, period, index, 'fim', e.target.value)} className="h-7 text-xs p-1 bg-white/70 focus:bg-white" />
          </div>
        )}
        {displayTime && <p className="font-mono text-xs font-bold text-gray-700">{displayTime}</p>}
        <div className="flex justify-between items-start">
          <p className="font-bold pr-2 flex-1 break-words">{training.treinamento}</p>
          <p className="font-mono text-xs bg-black/10 px-1.5 py-0.5 rounded">{formatDuration(training.duracao)}</p>
        </div>
        <div className="text-[11px] space-y-0.5">
          <p><span className="font-semibold">Responsável:</span> {training.responsavel}</p>
          <p><span className="font-semibold">Tipo:</span> {training.tipo}</p>
          <p><span className="font-semibold">Funções:</span> {Array.isArray(training.funcao) ? training.funcao.join(', ') : training.funcao}</p>
        </div>
      </div>
    </motion.div>
  );
};

const DroppableCell = ({ day, period, trainings, onMove, ...props }) => {
  const [{ isOver }, drop] = useDrop(() => ({
    accept: ItemType,
    canDrop: () => props.userRole === 'admin',
    drop: (item) => onMove(item, { day, period }),
    collect: (monitor) => ({ isOver: !!monitor.isOver() }),
  }));

  return (
    <div ref={drop} className={`p-2 rounded-lg h-full transition-colors ${isOver && props.userRole === 'admin' ? 'bg-yellow-100' : 'bg-gray-50'}`}>
      {props.children}
      <div className="space-y-2 mt-2">
        {trainings
          .filter(Boolean)
          .map((t, index) => (
            <DraggableTraining
              key={t.id || index}
              training={t}
              index={index}
              day={day}
              period={period}
              color={props.colorMap[t?.responsavel] || '#E5E7EB'}
              {...props}
            />
          ))}
      </div>
    </div>
  );
};

// === Componente principal ===
const ScheduleTab = ({ userRole }) => {
  const { toast } = useToast();
  const [schedule, setSchedule] = useState(null);
  const [responsibleColors, setResponsibleColors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  // Carrega a agenda do Supabase
  const loadScheduleData = async () => {
    const { data, error } = await supabase.from('schedules').select('schedule_data').eq('id', 1).single();

    if (error || !data || !data.schedule_data) {
      setSchedule(null);
    } else {
      // Limpa dados inválidos (ex: nulls na lista se houver)
      const sanitized = Object.fromEntries(
        Object.entries(data.schedule_data).map(([day, periods]) => [
          day,
          Object.fromEntries(
            Object.entries(periods).map(([period, list]) => [
              period,
              (list || []).filter(t => t && typeof t === 'object' && t.responsavel)
            ])
          )
        ])
      );
      setSchedule(sanitized);
    }
  };

  useEffect(() => {
    // Carrega cores salvas
    const savedColorsRaw = JSON.parse(localStorage.getItem('responsibleColors') || '{}');
    setResponsibleColors(savedColorsRaw);
    
    // Carrega a agenda
    loadScheduleData();
  }, []);

  // Listener de atualizações em tempo real
  useEffect(() => {
    const channel = supabase
      .channel('schedule-changes')
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'schedules', filter: 'id=eq.1' },
        (payload) => {
          if (payload.new.schedule_data) {
            const sanitized = Object.fromEntries(
              Object.entries(payload.new.schedule_data).map(([day, periods]) => [
                day,
                Object.fromEntries(
                  Object.entries(periods).map(([period, list]) => [
                    period,
                    (list || []).filter(t => t && typeof t === 'object' && t.responsavel)
                  ])
                )
              ])
            );
            setSchedule(sanitized);
          } else {
             setSchedule(null);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // CORREÇÃO: Função 'generateNewSchedule' foi REMOVIDA

  // Lógica de cores e responsáveis (sem alterações)
  const uniqueResponsibles = useMemo(() => {
    if (!schedule) return [];
    const responsibles = new Set();
    Object.values(schedule).forEach(day => {
      [...(day['Manhã'] || []), ...(day['Tarde'] || [])]
        .filter(training => training && training.responsavel)
        .forEach(training => responsibles.add(training.responsavel));
    });
    return Array.from(responsibles).sort();
  }, [schedule]);

  useEffect(() => {
    if (uniqueResponsibles.length > 0) {
      const newColors = { ...responsibleColors };
      let hasChanged = false;
      uniqueResponsibles.forEach(name => {
        if (!newColors[name]) {
          newColors[name] = getRandomPastelColor();
          hasChanged = true;
        }
      });
      if (hasChanged) {
        setResponsibleColors(newColors);
        localStorage.setItem('responsibleColors', JSON.stringify(newColors));
      }
    }
  }, [uniqueResponsibles, responsibleColors]);

  // Funções de manipulação da agenda (sem alterações)
  const saveSchedule = async (currentSchedule) => {
    if (userRole !== 'admin') return;
    setIsSaving(true);
    const dataToSave = currentSchedule ? { schedule_data: currentSchedule, updated_at: new Date() } : { schedule_data: null, updated_at: new Date() };
    const { error } = await supabase
      .from('schedules')
      .update(dataToSave)
      .eq('id', 1);

    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Agenda salva na nuvem." });
    }
    setIsSaving(false);
  };
  
  const updateSchedule = (updater) => {
    if (userRole !== 'admin') return;
    setSchedule(prev => {
      const newSchedule = prev ? JSON.parse(JSON.stringify(prev)) : null;
      if (newSchedule) {
        updater(newSchedule);
        saveSchedule(newSchedule); // Salva automaticamente no Supabase
      }
      return newSchedule;
    });
  };

  const handleTimeChange = (day, period, index, type, newTime) => updateSchedule(draft => {
    const t = draft[day][period][index];
    if (t) t.horario = { ...t.horario, [type]: newTime };
  });

  const handleReorder = (dragIndex, hoverIndex, day, period) => updateSchedule(draft => {
    const list = draft[day][period];
    const [dragged] = list.splice(dragIndex, 1);
    list.splice(hoverIndex, 0, dragged);
  });

  const moveTraining = (item, to) => updateSchedule(draft => {
    const sourceList = draft[item.from.day][item.from.period];
    const idx = sourceList.findIndex(t => t && t.id === item.training.id);
    if (idx > -1) {
      const [moved] = sourceList.splice(idx, 1);
      draft[to.day][to.period].push(moved);
    }
  });

  const handleDelete = (trainingId, day, period) => {
    if (window.confirm("Tem certeza?")) {
      updateSchedule(draft => {
        draft[day][period] = draft[day][period].filter(t => t && t.id !== trainingId);
      });
      toast({ title: "Treinamento removido" });
    }
  };

  const handlePrint = () => window.print();

  const handleClearSchedule = async () => {
    if (userRole !== 'admin' || !window.confirm("Isso limpará toda a agenda. Tem certeza?")) return;
    setSchedule(null);
    await saveSchedule(null); // Salva null no banco
    toast({ title: "Agenda Limpa" });
  };
  
  // RENDERIZAÇÃO
  // CORREÇÃO: O estado de "agenda vazia" foi simplificado
  if (!schedule) {
    return (
      <div className="text-center py-20 no-print bg-white rounded-lg border">
        <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h2 className="text-xl font-semibold">Nenhuma agenda ativa</h2>
        <p className="text-gray-500 mt-2">Vá para a aba "Integrações da Semana" para gerar uma nova agenda.</p>
        {/* O botão "Gerar Nova Agenda" foi REMOVIDO */}
      </div>
    );
  }

  const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const dayNames = { Monday: 'Segunda-feira', Tuesday: 'Terça-feira', Wednesday: 'Quarta-feira', Thursday: 'Quinta-feira', Friday: 'Sexta-feira' };

  return (
    <DndProvider backend={HTML5Backend}>
      <div className="space-y-6" id="schedule-to-print">
        <div className="flex justify-between items-center gap-4 no-print">
          <div>
            <h2 className="text-2xl font-bold">Agenda da Semana</h2>
            <p className="text-gray-500">As alterações são salvas automaticamente.</p>
          </div>
          <div className="flex items-center gap-2">
            {isSaving && <div className="flex items-center gap-2 text-sm text-gray-500"><Save className="w-4 h-4 animate-spin" /> Salvando...</div>}
            <Button onClick={handlePrint}><Printer className="w-4 h-4 mr-2" /> Imprimir</Button>
            {userRole === 'admin' && <Button onClick={handleClearSchedule} variant="destructive"><Eraser className="w-4 h-4 mr-2" /> Limpar Agenda</Button>}
          </div>
        </div>

        <div className="p-4 bg-white border rounded-lg no-print">
          <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2"><Palette size={16} />Controle de Cores</h3>
          <div className="flex flex-wrap gap-4">
            {uniqueResponsibles.map(name => (
              <div key={name} className="flex items-center gap-2">
                <input type="color" value={responsibleColors[name] || '#ffffff'} disabled={userRole !== 'admin'} onChange={(e) => {
                  if (userRole !== 'admin') return;
                  const newColors = { ...responsibleColors, [name]: e.target.value };
                  setResponsibleColors(newColors);
                  localStorage.setItem('responsibleColors', JSON.stringify(newColors));
                }} className="w-6 h-6 rounded-full border cursor-pointer disabled:cursor-not-allowed" />
                <span className="text-sm text-gray-600">{name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-5 gap-4">
          {weekDays.map((day) => (
            <div key={day} className="space-y-4">
              <h3 className="text-center font-bold text-gray-700">{dayNames[day]}</h3>
              <div className="space-y-4">
                {['Manhã', 'Tarde'].map(period => (
                  <DroppableCell
                    key={period}
                    day={day}
                    period={period}
                    trainings={schedule[day]?.[period] ?? []}
                    colorMap={responsibleColors}
                    onMove={moveTraining}
                    onDelete={handleDelete}
                    onReorder={handleReorder}
                    userRole={userRole}
                    onTimeChange={handleTimeChange}
                  >
                    <p className="text-sm font-semibold text-center text-gray-600">{period}</p>
                  </DroppableCell>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </DndProvider>
  );
};

export default ScheduleTab;