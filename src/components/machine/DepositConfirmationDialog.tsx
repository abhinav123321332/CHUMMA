import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Recycle, Gift } from "lucide-react";

interface DepositConfirmationDialogProps {
  isOpen: boolean;
  deposit: {
    material: "plastic" | "metal";
    points: number;
  } | null;
  onContinue: () => void;
  onEndSession: () => void;
}

const DepositConfirmationDialog = ({
  isOpen,
  deposit,
  onContinue,
  onEndSession,
}: DepositConfirmationDialogProps) => {
  if (!deposit) return null;

  const materialEmoji = deposit.material === "plastic" ? "🧴" : "🥫";
  const materialName = deposit.material.charAt(0).toUpperCase() + deposit.material.slice(1);

  return (
    <AlertDialog open={isOpen}>
      <AlertDialogContent className="max-w-sm">
        <AlertDialogHeader className="text-center">
          <div className="mx-auto mb-2 text-5xl">{materialEmoji}</div>
          <AlertDialogTitle className="text-xl text-center">
            {materialName} Deposited!
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center">
            <span className="text-2xl font-bold text-primary">+{deposit.points} points</span>
            <p className="mt-3 text-muted-foreground">
              Would you like to continue depositing or end your session?
            </p>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={onContinue}
            className="w-full"
            size="lg"
          >
            <Recycle className="h-4 w-4 mr-2" />
            Continue Depositing
          </Button>
          <Button
            onClick={onEndSession}
            variant="outline"
            className="w-full"
            size="lg"
          >
            <Gift className="h-4 w-4 mr-2" />
            End Session & Claim Reward
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default DepositConfirmationDialog;
