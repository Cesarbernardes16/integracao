import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import Papa from "papaparse";

export function TrainingsTab({ session }) {
  const [trainings, setTrainings] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  
  // CORREÇÃO 1: Adicionado `duracao` ao estado inicial
  const [currentTraining, setCurrentTraining] = useState({
    id: null,
    funcao: "",
    treinamento: "",
    tipo: "",
    responsavel: "",
    duracao: 0, // <-- ADICIONADO
  });
  
  const [trainingToDelete, setTrainingToDelete] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    fetchTrainings();
  }, []);

  const fetchTrainings = async () => {
    const { data, error } = await supabase.from("trainings").select("*");
    if (error) console.log("Error fetching trainings: ", error);
    else setTrainings(data);
  };

  const handleInputChange = (e) => {
    const { id, value, type } = e.target;
    // CORREÇÃO: Trata o campo `duracao` como número
    const finalValue = type === 'number' ? parseInt(value, 10) || 0 : value;
    setCurrentTraining({ ...currentTraining, [id]: finalValue });
  };

  const handleSave = async () => {
    if (currentTraining.id) {
      // Edit
      const { error } = await supabase
        .from("trainings")
        .update(currentTraining)
        .eq("id", currentTraining.id);
      if (error) {
        console.log("error", error);
        toast({
          title: "Erro ao atualizar treinamento",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Sucesso",
          description: "Treinamento atualizado com sucesso!",
        });
      }
    } else {
      // Add
      const { error } = await supabase
        .from("trainings")
        .insert([currentTraining]);
      if (error) {
        console.log("error", error);
        toast({
          title: "Erro ao adicionar treinamento",
          description: error.message,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Sucesso",
          description: "Treinamento adicionado com sucesso!",
        });
      }
    }
    setIsDialogOpen(false);
    fetchTrainings();
  };

  const openAddDialog = () => {
    setCurrentTraining({
      id: null,
      funcao: "",
      treinamento: "",
      tipo: "",
      responsavel: "",
      duracao: 0, // <-- ADICIONADO
    });
    setIsDialogOpen(true);
  };

  const openEditDialog = (training) => {
    setCurrentTraining(training);
    setIsDialogOpen(true);
  };

  const openDeleteDialog = (training) => {
    setTrainingToDelete(training);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    const { error } = await supabase
      .from("trainings")
      .delete()
      .eq("id", trainingToDelete.id);
    if (error) {
      console.log("error", error);
      toast({
        title: "Erro ao excluir treinamento",
        description: error.message,
        variant: "destructive",
      });
    } else {
      toast({
        title: "Sucesso",
        description: "Treinamento excluído com sucesso!",
      });
      fetchTrainings();
    }
    setIsDeleteDialogOpen(false);
    setTrainingToDelete(null);
  };

  const handleImportCSV = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      encoding: "UTF-8",
      complete: async (results) => {
        const dataToInsert = results.data.map((row) => ({
          funcao: row.funcao,
          treinamento: row.treinamento,
          tipo: row.tipo,
          responsavel: row.responsavel,
          // CORREÇÃO: Inclui a duração (em minutos) na importação do CSV
          duracao: parseInt(row.duracao_minutos, 10) || 0, // Assumindo que a coluna no CSV se chama 'duracao_minutos'
        }));

        const { error } = await supabase.functions.invoke("import-csv", {
          body: { trainings: dataToInsert },
        });

        if (error) {
          toast({
            title: "Erro ao importar CSV",
            description: error.message,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Sucesso",
            description: "CSV importado com sucesso!",
          });
          fetchTrainings();
        }
      },
      error: (err) => {
        toast({
          title: "Erro ao ler o arquivo CSV",
          description: err.message,
          variant: "destructive",
        });
      },
    });
    // Reset file input
    event.target.value = null;
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">Matriz de Treinamentos</h2>
        <div className="flex gap-2">
          {/* Esta verificação agora funciona, pois `session` é recebida corretamente */}
          {session.user_role === "admin" && (
            <>
              <Button onClick={() => document.getElementById("csv-input").click()}>
                Importar CSV
              </Button>
              <Input
                type="file"
                id="csv-input"
                className="hidden"
                accept=".csv"
                onChange={handleImportCSV}
              />
            </>
          )}
          <Button onClick={openAddDialog}>Adicionar Treinamento</Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full bg-white border border-gray-200">
          <thead>
            <tr className="bg-gray-100">
              <th className="py-2 px-4 border-b text-left">Função</th>
              <th className="py-2 px-4 border-b text-left">Treinamento</th>
              <th className="py-2 px-4 border-b text-left">Tipo</th>
              <th className="py-2 px-4 border-b text-left">Responsável</th>
              {/* CORREÇÃO: Adicionada coluna de duração */}
              <th className="py-2 px-4 border-b text-left">Duração (min)</th>
              <th className="py-2 px-4 border-b text-left">Ações</th>
            </tr>
          </thead>
          <tbody>
            {trainings.map((training) => (
              <tr key={training.id}>
                <td className="py-2 px-4 border-b">{training.funcao}</td>
                <td className="py-2 px-4 border-b">{training.treinamento}</td>
                <td className="py-2 px-4 border-b">{training.tipo}</td>
                <td className="py-2 px-4 border-b">{training.responsavel}</td>
                {/* CORREÇÃO: Adicionada célula de duração */}
                <td className="py-2 px-4 border-b">{training.duracao}</td>
                <td className="py-2 px-4 border-b">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDialog(training)}
                  >
                    Editar
                  </Button>
                  {session.user_role === "admin" && (
                    <Button
                      variant="destructive"
                      size="sm"
                      className="ml-2"
                      onClick={() => openDeleteDialog(training)}
                    >
                      Excluir
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {currentTraining.id ? "Editar Treinamento" : "Adicionar Treinamento"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="funcao" className="text-right">
                Função
              </Label>
              <Input
                id="funcao"
                value={currentTraining.funcao}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="treinamento" className="text-right">
                Treinamento
              </Label>
              <Input
                id="treinamento"
                value={currentTraining.treinamento}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="tipo" className="text-right">
                Tipo
              </Label>
              <Input
                id="tipo"
                value={currentTraining.tipo}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="responsavel" className="text-right">
                Responsável
              </Label>
              <Input
                id="responsavel"
                value={currentTraining.responsavel}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
            {/* CORREÇÃO 2: Adicionado campo de Duração no formulário */}
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="duracao" className="text-right">
                Duração (min)
              </Label>
              <Input
                id="duracao"
                type="number"
                value={currentTraining.duracao}
                onChange={handleInputChange}
                className="col-span-3"
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Exclusão</DialogTitle>
          </DialogHeader>
          <p>
            Tem certeza que deseja excluir o treinamento{" "}
            <strong>{trainingToDelete?.treinamento}</strong>?
          </p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}