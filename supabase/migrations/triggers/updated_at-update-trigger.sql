-- Create trigger for user table [1/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for transaction table [2/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.transaction
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for post table [3/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.post
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for wallet table [4/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.wallet
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for kyc table [5/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.kyc
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for terms table [6/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.terms
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for pin table [7/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.pin
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for user_push_token table [8/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user_push_token
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for disposable_email_domain table [9/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.disposable_email_domain
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for user_report table [10/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.user_report
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for media_vector table [11/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.media_vector
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for relayer table [12/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.relayer
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for rpc table [13/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.rpc
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for token table [14/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.token
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();

-- Create trigger for smart_contract_abi table [15/15]

CREATE OR REPLACE TRIGGER updated_at_update_trigger
BEFORE UPDATE ON public.smart_contract_abi
FOR EACH ROW
EXECUTE FUNCTION updated_at_update_policy();